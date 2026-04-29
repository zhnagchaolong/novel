'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, User, BookOpen, BookmarkPlus, BookmarkCheck, Download, Trash2, Loader2 } from 'lucide-react';
import { decodeBase64Url } from '@/lib/codec';
import { proxyImage } from '@/lib/image-proxy';
import { api } from '@/lib/api-client';
import {
  getBookCacheMeta,
  setBookCacheMeta,
  removeBookCacheMeta,
  getCachedChapterCount,
  isBookFullyCached,
} from '@/lib/book-cache';
import { setCachedChapter, deleteCachedChapter } from '@/lib/chapter-cache';
import { Skeleton } from '@/components/ui/skeleton';
import { ChapterList } from '@/components/chapter-list';
import { useAppStore } from '@/lib/store';
import { ThemeToggle } from '@/components/theme-toggle';
import type { BookData, ChapterItem } from '@/types';

interface BookPageProps {
  params: Promise<{ id: string }>;
}

export default function BookPage({ params }: BookPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [bookUrl, setBookUrl] = useState<string>('');
  const [bookData, setBookData] = useState<BookData | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const shelf = useAppStore((state) => state.shelf);
  const history = useAppStore((state) => state.history);
  const addToShelf = useAppStore((state) => state.addToShelf);
  const removeFromShelf = useAppStore((state) => state.removeFromShelf);
  const activeSourceId = useAppStore((state) => state.activeSourceId);
  const isInShelf = bookData ? shelf.some((s) => s.bookUrl === bookData.url) : false;

  // Read source from URL query param, fallback to shelf/history/activeSourceId
  const urlSourceId = searchParams.get('source');
  const sourceId = useMemo(() => {
    if (urlSourceId) return urlSourceId;
    const shelfItem = shelf.find((s) => s.bookUrl === bookUrl);
    if (shelfItem?.sourceId) return shelfItem.sourceId;
    const historyItem = history.find((h) => h.bookUrl === bookUrl);
    if (historyItem?.sourceId) return historyItem.sourceId;
    return activeSourceId;
  }, [shelf, history, bookUrl, activeSourceId, urlSourceId]);

  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadTotal, setDownloadTotal] = useState(0);
  const [cachedCount, setCachedCount] = useState(0);
  const [isFullyCached, setIsFullyCached] = useState(false);
  const abortRef = useRef(false);

  useEffect(() => {
    if (!bookData) return;
    const url = bookData.url;
    async function checkCache() {
      const count = await getCachedChapterCount(url);
      const fully = await isBookFullyCached(url);
      setCachedCount(count);
      setIsFullyCached(fully);
    }
    checkCache();
  }, [bookData]);

  useEffect(() => {
    params.then(({ id }) => {
      try {
        const decoded = decodeBase64Url(id);
        setBookUrl(decoded);
      } catch {
        setError('无效的书籍链接');
        setLoading(false);
      }
    });
  }, [params]);

  useEffect(() => {
    if (!bookUrl) return;

    async function fetchBook() {
      try {
        const data = await api.book(bookUrl, sourceId);
        setBookData(data.bookData);
        setChapters(data.chapters);
      } catch (err) {
        setError(err instanceof Error ? err.message : '网络异常，请重试');
      } finally {
        setLoading(false);
      }
    }

    fetchBook();
  }, [bookUrl, sourceId]);

  const handleChapterClick = useCallback(
    (chapter: ChapterItem) => {
      const sourceParam = sourceId ? `?source=${encodeURIComponent(sourceId)}` : '';
      router.push(`/read/${chapter.id}${sourceParam}`);
    },
    [router, sourceId]
  );

  const handleBack = useCallback(() => {
    router.back();
  }, [router]);

  const handleDownload = useCallback(async () => {
    if (downloading) {
      abortRef.current = true;
      setDownloading(false);
      return;
    }

    if (!bookData || chapters.length === 0) return;

    if (isFullyCached) {
      await removeBookCacheMeta(bookData.url);
      for (const ch of chapters) {
        await deleteCachedChapter(ch.url);
      }
      setIsFullyCached(false);
      setCachedCount(0);
      return;
    }

    abortRef.current = false;
    setDownloading(true);
    setDownloadTotal(chapters.length);
    setDownloadProgress(cachedCount);

    let meta = await getBookCacheMeta(bookData.url);
    if (!meta) {
      meta = {
        bookUrl: bookData.url,
        bookTitle: bookData.title,
        cachedChapterUrls: [],
        totalChapters: chapters.length,
        updatedAt: Date.now(),
      };
    }
    meta.totalChapters = chapters.length;

    const batchSize = 3;
    for (let i = 0; i < chapters.length; i += batchSize) {
      if (abortRef.current) break;

      const batch = chapters.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (ch) => {
          if (abortRef.current) return;
          if (meta!.cachedChapterUrls.includes(ch.url)) return;

          try {
            const data = await api.chapter(ch.url, sourceId);
            await setCachedChapter(ch.url, data);
            meta!.cachedChapterUrls.push(ch.url);
            meta!.updatedAt = Date.now();
          } catch {
            // Silently fail for individual chapters
          }
        })
      );

      setDownloadProgress(meta.cachedChapterUrls.length);
      await setBookCacheMeta(meta);
    }

    const fully = await isBookFullyCached(bookData.url);
    setIsFullyCached(fully);
    setCachedCount(meta.cachedChapterUrls.length);
    setDownloading(false);
  }, [downloading, bookData, chapters, cachedCount, isFullyCached, sourceId]);

  if (error) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-4">
        <div className="text-center space-y-4">
          <p className="text-destructive text-sm">{error}</p>
          <button
            onClick={handleBack}
            className="text-sm text-muted-foreground hover:text-foreground underline underline-offset-4"
          >
            返回首页
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b border-border/40">
        <div className="max-w-3xl mx-auto px-4 h-12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={handleBack}
              className="p-1.5 rounded-md hover:bg-accent transition-colors shrink-0"
              aria-label="返回"
            >
              <ArrowLeft className="w-4 h-4 text-muted-foreground" />
            </button>
            <span className="text-sm font-medium text-foreground truncate">
              {loading ? '加载中...' : bookData?.title}
            </span>
          </div>
          <ThemeToggle size="sm" />
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Book Info */}
        <section className="flex gap-4">
          <div className="relative shrink-0 w-20 h-28 rounded-lg bg-muted flex items-center justify-center overflow-hidden">
            {loading ? (
              <Skeleton className="w-full h-full rounded-lg" />
            ) : bookData?.cover ? (
              <Image
                src={proxyImage(bookData.cover)}
                alt={bookData.title}
                fill
                unoptimized
                className="object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <BookOpen className="w-8 h-8 text-muted-foreground/30" />
            )}
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            {loading ? (
              <>
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-16 w-full" />
              </>
            ) : (
              <>
                <h1 className="text-lg font-medium text-foreground">
                  {bookData?.title}
                </h1>
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <User className="w-3.5 h-3.5" />
                  <span>{bookData?.author || '未知作者'}</span>
                </div>
                <p className="text-sm text-muted-foreground/80 leading-relaxed line-clamp-4">
                  {bookData?.intro || '暂无简介'}
                </p>
                {!loading && bookData && (
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      onClick={() => {
                        if (isInShelf) {
                          removeFromShelf(bookData.url);
                        } else {
                          addToShelf({
                            bookUrl: bookData.url,
                            bookTitle: bookData.title,
                            author: bookData.author,
                            cover: bookData.cover,
                            latestChapter: chapters[chapters.length - 1]?.title,
                          });
                        }
                      }}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-muted hover:bg-border text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {isInShelf ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          已在书架
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          加入书架
                        </>
                      )}
                    </button>
                    <button
                      onClick={handleDownload}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-muted hover:bg-border text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                      title={isFullyCached ? '清除离线缓存' : downloading ? '点击取消下载' : '下载全书到本地'}
                    >
                      {downloading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          下载中 {downloadProgress}/{downloadTotal}
                        </>
                      ) : isFullyCached ? (
                        <>
                          <Trash2 className="w-3.5 h-3.5" />
                          清除缓存
                        </>
                      ) : cachedCount > 0 ? (
                        <>
                          <Download className="w-3.5 h-3.5" />
                          续传 {cachedCount}/{chapters.length}
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" />
                          下载全书
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Chapter List */}
        <section>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <ChapterList
              chapters={chapters}
              onChapterClick={handleChapterClick}
            />
          )}
        </section>
      </div>
    </main>
  );
}
