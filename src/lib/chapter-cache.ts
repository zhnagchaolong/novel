import { get, set, del } from 'idb-keyval';
import { encodeBase64Url } from './codec';
import type { ChapterData } from '@/types';

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface CacheEntry {
  data: ChapterData;
  timestamp: number;
}

function getKey(url: string): string {
  return `minimal-reader-chapter::${encodeBase64Url(url)}`;
}

export async function getCachedChapter(url: string): Promise<ChapterData | null> {
  try {
    const entry = await get<CacheEntry>(getKey(url));
    if (!entry) return null;
    if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
      await del(getKey(url));
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

export async function setCachedChapter(url: string, data: ChapterData): Promise<void> {
  try {
    await set(getKey(url), { data, timestamp: Date.now() });
  } catch {
    // Silently fail
  }
}

export async function deleteCachedChapter(url: string): Promise<void> {
  try {
    await del(getKey(url));
  } catch {
    // Silently fail
  }
}

export async function clearChapterCache(): Promise<void> {
  // Cannot efficiently clear all with independent keys.
  // Consumers should delete individual chapters via deleteCachedChapter.
  // This function is kept for API compatibility but is a no-op.
}
