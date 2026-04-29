import { get, set, del } from 'idb-keyval';
import { encodeBase64Url } from './codec';

export interface BookCacheMeta {
  bookUrl: string;
  bookTitle: string;
  cachedChapterUrls: string[];
  totalChapters: number;
  updatedAt: number;
}

function getKey(bookUrl: string): string {
  return `minimal-reader-book-meta::${encodeBase64Url(bookUrl)}`;
}

export async function getBookCacheMeta(bookUrl: string): Promise<BookCacheMeta | null> {
  try {
    return (await get<BookCacheMeta>(getKey(bookUrl))) ?? null;
  } catch {
    return null;
  }
}

export async function setBookCacheMeta(meta: BookCacheMeta): Promise<void> {
  try {
    await set(getKey(meta.bookUrl), meta);
  } catch {
    // Silently fail
  }
}

export async function removeBookCacheMeta(bookUrl: string): Promise<void> {
  try {
    await del(getKey(bookUrl));
  } catch {
    // Silently fail
  }
}

export async function getCachedChapterCount(bookUrl: string): Promise<number> {
  const meta = await getBookCacheMeta(bookUrl);
  return meta?.cachedChapterUrls.length || 0;
}

const CACHE_META_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function isBookFullyCached(bookUrl: string): Promise<boolean> {
  const meta = await getBookCacheMeta(bookUrl);
  if (!meta) return false;
  // If the cache meta is stale (e.g. book has been updated with new chapters),
  // treat it as not fully cached so the UI can refresh.
  if (Date.now() - meta.updatedAt > CACHE_META_TTL_MS) return false;
  return meta.cachedChapterUrls.length >= meta.totalChapters && meta.totalChapters > 0;
}

// Serialize writes per book to prevent race conditions when multiple chapters
// are cached concurrently (prefetch + current chapter + batch download).
const pendingMetaWrites = new Map<string, Promise<void>>();

export async function addCachedChapterToMeta(
  bookUrl: string,
  chapterUrl: string,
  partial?: Partial<Omit<BookCacheMeta, 'bookUrl' | 'cachedChapterUrls'>>
): Promise<void> {
  const previous = pendingMetaWrites.get(bookUrl);
  const current = (async () => {
    try {
      if (previous) await previous;
      let meta = await getBookCacheMeta(bookUrl);
      if (!meta) {
        meta = {
          bookUrl,
          bookTitle: partial?.bookTitle || '',
          cachedChapterUrls: [],
          totalChapters: partial?.totalChapters || 0,
          updatedAt: Date.now(),
        };
      }
      if (!meta.cachedChapterUrls.includes(chapterUrl)) {
        meta.cachedChapterUrls.push(chapterUrl);
        meta.updatedAt = Date.now();
        await setBookCacheMeta(meta);
      }
    } catch {
      // Silently fail
    }
  })();
  pendingMetaWrites.set(bookUrl, current);
  await current;
  if (pendingMetaWrites.get(bookUrl) === current) {
    pendingMetaWrites.delete(bookUrl);
  }
}
