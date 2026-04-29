'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { encodeBase64Url, decodeBase64Url } from '@/lib/codec';
import { getCachedChapter, setCachedChapter } from '@/lib/chapter-cache';
import { addCachedChapterToMeta } from '@/lib/book-cache';
import { isPhraseBlocked, removeBlockedKeywords, getActualWordCount } from '@/lib/reader-utils';
import { getBookCacheMeta } from '@/lib/book-cache';
import { api } from '@/lib/api-client';
import { useAppStore, type FontFamily } from '@/lib/store';
import { ReaderHeader } from './components/reader-header';
import { ReaderContent } from './components/reader-content';
import { ReaderControls } from './components/reader-controls';
import { TocDrawer } from './components/toc-drawer';
import type { ChapterData, ChapterItem } from '@/types';

// L1 runtime chapter cache — LRU with max 50 entries to prevent unbounded memory growth
class LRUCache<K, V> {
  private cache = new Map<K, V>();
  constructor(private maxSize: number) {}
  get(key: K): V | undefined {
    const value = this.cache.get(key);
    if (value !== undefined) {
      this.cache.delete(key);
      this.cache.set(key, value);
    }
    return value;
  }
  set(key: K, value: V): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) this.cache.delete(firstKey);
    }
    this.cache.set(key, value);
  }
  has(key: K): boolean {
    return this.cache.has(key);
  }
}
const l1ChapterCache = new LRUCache<string, ChapterData>(50);

interface ReadPageProps {
  params: Promise<{ chapter_id: string }>;
}

export default function ReadPage({ params }: ReadPageProps) {
  const router = useRouter();
  const [chapterUrl, setChapterUrl] = useState<string>('');
  const [chapter, setChapter] = useState<ChapterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showControls, setShowControls] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [tocChapters, setTocChapters] = useState<ChapterItem[]>([]);
  const [tocLoading, setTocLoading] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [downloadingCount, setDownloadingCount] = useState(0);
  const [cachedUrls, setCachedUrls] = useState<Set<string>>(new Set());
  const [autoReading, setAutoReading] = useState(false);
  const [autoReadingSpeed, setAutoReadingSpeed] = useState(1.0);
  const autoReadingRef = useRef<NodeJS.Timeout | null>(null);

  const fontSize = useAppStore((state) => state.settings.fontSize);
  const fontFamily = useAppStore((state) => state.settings.fontFamily);
  const lineHeight = useAppStore((state) => state.settings.lineHeight);
  const activeSourceId = useAppStore((state) => state.activeSourceId);
  const readingPositions = useAppStore((state) => state.readingPositions);
  const setReadingPosition = useAppStore((state) => state.setReadingPosition);
  const addReadingTime = useAppStore((state) => state.addReadingTime);
  const addReadingWords = useAppStore((state) => state.addReadingWords);
  const shelf = useAppStore((state) => state.shelf);
  const history = useAppStore((state) => state.history);
  const mainRef = useRef<HTMLElement>(null);
  const readStartRef = useRef<number>(0);
  const countedChapterRef = useRef<Set<string>>(new Set());
  const hasRestoredRef = useRef<string>('');
  const activeChapterUrlRef = useRef<string>('');
  const isFetchingTocRef = useRef(false);
  const hasScannedRef = useRef<string>('');

  const searchParams = useSearchParams();
  // Read source from URL query param, fallback to shelf/history/activeSourceId
  const urlSourceId = searchParams.get('source');
  const sourceId = useMemo(() => {
    if (urlSourceId) return urlSourceId;
    const historyItem = history.find((h) => h.chapterUrl === chapterUrl);
    if (historyItem?.sourceId) return historyItem.sourceId;
    const shelfItem = shelf.find((s) => s.currentChapterUrl === chapterUrl);
    if (shelfItem?.sourceId) return shelfItem.sourceId;
    return activeSourceId;
  }, [history, shelf, chapterUrl, activeSourceId, urlSourceId]);

  // Check if current chapter is available offline
  useEffect(() => {
    if (!chapterUrl) return;
    async function checkOffline() {
      const cached = await getCachedChapter(chapterUrl);
      setIsOffline(!!cached);
    }
    checkOffline();
  }, [chapterUrl, addReadingWords]);

  // Load cached chapter urls for this book.
  // When tocUrl changes, reset cachedUrls to avoid mixing cache state across books.
  useEffect(() => {
    if (!chapter?.tocUrl) return;
    const tocUrl = chapter.tocUrl;
    async function loadCached() {
      const meta = await getBookCacheMeta(tocUrl);
      const next = new Set<string>();
      if (meta) {
        for (const url of meta.cachedChapterUrls) {
          next.add(url);
        }
      }
      setCachedUrls(next);
    }
    loadCached();
  }, [chapter?.tocUrl]);

  // Scan TOC chapters to verify cache state and recover missing BookCacheMeta entries
  useEffect(() => {
    if (!chapter?.tocUrl || tocChapters.length === 0) return;
    const tocUrl = chapter.tocUrl;
    const bookTitle = chapter.bookTitle;
    async function scanTocCache() {
      const urlsToCheck = tocChapters
        .filter((c) => !cachedUrls.has(c.url))
        .map((c) => c.url);
      if (urlsToCheck.length === 0) return;

      const found: string[] = [];
      const batchSize = 20;
      for (let i = 0; i < urlsToCheck.length; i += batchSize) {
        const batch = urlsToCheck.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (url) => {
            const data = await getCachedChapter(url);
            if (data) found.push(url);
          })
        );
      }

      if (found.length > 0) {
        setCachedUrls((prev) => {
          const next = new Set(prev);
          for (const url of found) next.add(url);
          return next;
        });
        for (const url of found) {
          addCachedChapterToMeta(tocUrl, url, {
            bookTitle,
            totalChapters: tocChapters.length,
          }).catch(() => {});
        }
      }
    }
    scanTocCache();
  }, [chapter?.tocUrl, tocChapters, chapter?.bookTitle, cachedUrls]);



  // Decode chapter URL from params
  useEffect(() => {
    params.then(({ chapter_id }) => {
      try {
        const decoded = decodeBase64Url(chapter_id);
        setChapterUrl(decoded);
      } catch {
        setError('无效的章节链接');
        setLoading(false);
      }
    });
  }, [params]);

  // Fetch chapter data
  useEffect(() => {
    if (!chapterUrl) return;
    activeChapterUrlRef.current = chapterUrl;

    async function fetchChapter(targetUrl: string) {
      // 1. L1 cache hit — instant render
      if (l1ChapterCache.has(targetUrl)) {
        const cached = l1ChapterCache.get(targetUrl)!;
        if (activeChapterUrlRef.current !== targetUrl) return null;
        setChapter(cached);
        setLoading(false);
        return cached;
      }

      // 2. L2 IndexedDB cache hit
      const l2Cached = await getCachedChapter(targetUrl);
      if (activeChapterUrlRef.current !== targetUrl) return null;
      if (l2Cached) {
        l1ChapterCache.set(targetUrl, l2Cached);
        setChapter(l2Cached);
        setLoading(false);
        setCachedUrls((prev) => { const next = new Set(prev); next.add(targetUrl); return next; });
        if (l2Cached.tocUrl) {
          addCachedChapterToMeta(l2Cached.tocUrl, targetUrl, { bookTitle: l2Cached.bookTitle }).catch(() => {});
        }
        return l2Cached;
      }

      if (activeChapterUrlRef.current !== targetUrl) return null;
      setLoading(true);
      setError(null);

      try {
        const data = await api.chapter(targetUrl, sourceId);
        if (activeChapterUrlRef.current !== targetUrl) return null;
        setChapter(data);
        l1ChapterCache.set(targetUrl, data);
        setCachedChapter(targetUrl, data);
        setCachedUrls((prev) => { const next = new Set(prev); next.add(targetUrl); return next; });
        if (data.tocUrl) {
          addCachedChapterToMeta(data.tocUrl, targetUrl, { bookTitle: data.bookTitle }).catch(() => {});
        }
        return data;
      } catch (err) {
        if (activeChapterUrlRef.current !== targetUrl) return null;
        setError(err instanceof Error ? err.message : '网络异常，请重试');
        return null;
      } finally {
        if (activeChapterUrlRef.current === targetUrl) {
          setLoading(false);
        }
      }
    }

    fetchChapter(chapterUrl).then((data) => {
      if (!data || activeChapterUrlRef.current !== chapterUrl) return;

      // Record reading words once per chapter per session (after block rules applied)
      if (!countedChapterRef.current.has(data.url)) {
        countedChapterRef.current.add(data.url);
        const dateKey = new Date().toISOString().slice(0, 10);
        const blockRules = useAppStore.getState().settings.blockRules;
        const wordCount = getActualWordCount(data.content, blockRules);
        addReadingWords(dateKey, data.url, wordCount);
      }

      // Persist reading progress via store snapshot (isolates from React deps)
      if (data.bookTitle && data.title) {
        const tocUrl = data.tocUrl || '';
        const store = useAppStore.getState();
        const shelfItem = store.shelf.find((s) => s.bookUrl === tocUrl);

        store.addToHistory({
          bookUrl: tocUrl,
          bookTitle: data.bookTitle,
          author: shelfItem?.author || '',
          chapterUrl: data.url,
          chapterTitle: data.title,
          timestamp: Date.now(),
        });

        if (tocUrl) {
          api.book(tocUrl, sourceId)
            .then((bookData) => {
              if (activeChapterUrlRef.current !== chapterUrl) return;
              const author = bookData.bookData.author || '';
              if (author) store.updateHistoryAuthor(tocUrl, author);
              const idx = bookData.chapters.findIndex(
                (c: ChapterItem) => c.url === data.url
              );
              store.updateShelfProgress(tocUrl, {
                totalChapters: bookData.chapters.length,
                currentChapterUrl: data.url,
                currentChapterTitle: data.title,
                currentChapterIndex: idx >= 0 ? idx : undefined,
              });
              if (author && shelfItem && !shelfItem.author) {
                store.updateShelfProgress(tocUrl, { author });
              }
            })
            .catch(() => {
              // Silently fail
            });
        }
      }

      // 2. Pre-fetch next chapter when browser is idle
      if (data.nextUrl) {
        const doPrefetch = () => {
          if (l1ChapterCache.has(data.nextUrl!)) return;
          getCachedChapter(data.nextUrl!).then((cached) => {
            if (cached) {
              l1ChapterCache.set(data.nextUrl!, cached);
              setCachedUrls((prev) => { const next = new Set(prev); next.add(data.nextUrl!); return next; });
              if (cached.tocUrl) {
                addCachedChapterToMeta(cached.tocUrl, data.nextUrl!, { bookTitle: cached.bookTitle }).catch(() => {});
              }
              return;
            }
            api.chapter(data.nextUrl!, sourceId)
              .then((prefetchData) => {
                l1ChapterCache.set(data.nextUrl!, prefetchData);
                setCachedChapter(data.nextUrl!, prefetchData);
                setCachedUrls((prev) => { const next = new Set(prev); next.add(data.nextUrl!); return next; });
                if (prefetchData.tocUrl) {
                  addCachedChapterToMeta(prefetchData.tocUrl, data.nextUrl!, { bookTitle: prefetchData.bookTitle }).catch(() => {});
                }
              })
              .catch(() => {
                // Silently fail
              });
          });
        };

        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(doPrefetch, { timeout: 2000 });
        } else {
          setTimeout(doPrefetch, 500);
        }
      }
    });

    return () => {
      activeChapterUrlRef.current = '';
    };
  }, [chapterUrl, sourceId]);

  // Auto-fetch TOC when chapter loads (for progress bar accuracy)
  useEffect(() => {
    if (!chapter?.tocUrl || tocChapters.length > 0 || isFetchingTocRef.current) return;

    const tocUrl = chapter.tocUrl;

    async function fetchToc() {
      isFetchingTocRef.current = true;
      setTocLoading(true);
      try {
        const data = await api.book(tocUrl, sourceId);
        setTocChapters(data.chapters);
      } catch {
        // Silently fail for TOC
      } finally {
        setTocLoading(false);
        isFetchingTocRef.current = false;
      }
    }

    fetchToc();
  }, [chapter?.tocUrl, tocChapters.length, sourceId]);

  // Fetch TOC when drawer opens (if not already loaded)
  useEffect(() => {
    if (!showToc || !chapter?.tocUrl || tocChapters.length > 0 || isFetchingTocRef.current) return;

    const tocUrl = chapter.tocUrl;

    async function fetchToc() {
      isFetchingTocRef.current = true;
      setTocLoading(true);
      try {
        const data = await api.book(tocUrl, sourceId);
        setTocChapters(data.chapters);
      } catch {
        // Silently fail for TOC
      } finally {
        setTocLoading(false);
        isFetchingTocRef.current = false;
      }
    }

    fetchToc();
  }, [showToc, chapter?.tocUrl, tocChapters.length, sourceId]);

  const handleTap = useCallback(
    (e: React.MouseEvent) => {
      // Ignore if text is selected
      const selection = window.getSelection();
      if (selection && selection.toString().length > 0) return;

      // Ignore if clicking on interactive elements
      const target = e.target as HTMLElement;
      if (
        target.closest('a') ||
        target.closest('button') ||
        target.closest('[role="button"]')
      ) {
        return;
      }

      setShowControls((prev) => !prev);
      setShowToc(false);
    },
    []
  );

  const navigateToChapter = useCallback(
    (url: string | null) => {
      if (!url) return;
      // Flush latest scroll position before navigating away so the debounce
      // timeout doesn't get cleared by the unmount and lose the position.
      if (chapterUrl && window.scrollY > 0) {
        setReadingPosition(chapterUrl, window.scrollY);
      }
      setShowControls(false);
      const id = encodeBase64Url(url);
      const sourceParam = sourceId ? `?source=${encodeURIComponent(sourceId)}` : '';
      router.push(`/read/${id}${sourceParam}`);
    },
    [router, chapterUrl, setReadingPosition, sourceId]
  );

  const handleTocChapterClick = useCallback(
    (item: ChapterItem) => {
      setShowToc(false);
      setShowControls(false);
      navigateToChapter(item.url);
    },
    [navigateToChapter]
  );

  const downloadChapterUrls = useCallback(async (
    urls: string[],
    bookUrl?: string,
    partialMeta?: { bookTitle?: string; totalChapters?: number }
  ) => {
    if (urls.length === 0) return;
    setDownloadingCount(urls.length);
    const batchSize = 3;
    let done = 0;

    for (let i = 0; i < urls.length; i += batchSize) {
      const batch = urls.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (url) => {
          try {
            // Skip if already cached
            const existing = await getCachedChapter(url);
            if (existing) {
              setCachedUrls((prev) => {
                const next = new Set(prev);
                next.add(url);
                return next;
              });
              if (bookUrl) {
                addCachedChapterToMeta(bookUrl, url, partialMeta).catch(() => {});
              }
              if (url === chapterUrl) setIsOffline(true);
              done++;
              return;
            }

            const data = await api.chapter(url, sourceId);
            await setCachedChapter(url, data);
            setCachedUrls((prev) => {
              const next = new Set(prev);
              next.add(url);
              return next;
            });
            if (bookUrl) {
              addCachedChapterToMeta(bookUrl, url, partialMeta).catch(() => {});
            }
            if (url === chapterUrl) setIsOffline(true);
          } catch {
            // ignore
          }
          done++;
        })
      );
      setDownloadingCount(Math.max(0, urls.length - done));
    }

    setDownloadingCount(0);
  }, [chapterUrl, sourceId]);

  const handleCacheCurrent = useCallback(() => {
    if (!chapterUrl) return;
    downloadChapterUrls([chapterUrl], chapter?.tocUrl ?? undefined, {
      bookTitle: chapter?.bookTitle,
      totalChapters: tocChapters.length || undefined,
    });
  }, [chapterUrl, chapter, tocChapters.length, downloadChapterUrls]);

  const handleCacheNext = useCallback((count: number) => {
    if (!chapterUrl || !tocChapters.length) return;
    const idx = tocChapters.findIndex((c) => c.url === chapterUrl);
    if (idx < 0) return;
    const toCache = tocChapters
      .slice(idx + 1, idx + 1 + count)
      .map((c) => c.url)
      .filter((url) => !cachedUrls.has(url));
    downloadChapterUrls(toCache, chapter?.tocUrl ?? undefined, {
      bookTitle: chapter?.bookTitle,
      totalChapters: tocChapters.length,
    });
  }, [chapterUrl, tocChapters, cachedUrls, downloadChapterUrls, chapter]);

  const handleCacheAll = useCallback(() => {
    if (!tocChapters.length) return;
    const toCache = tocChapters
      .map((c) => c.url)
      .filter((url) => !cachedUrls.has(url));
    downloadChapterUrls(toCache, chapter?.tocUrl ?? undefined, {
      bookTitle: chapter?.bookTitle,
      totalChapters: tocChapters.length,
    });
  }, [tocChapters, cachedUrls, downloadChapterUrls, chapter]);

  const handleExportTxt = useCallback(async (range: 'all' | number = 'all') => {
    if (!chapter?.bookTitle || cachedUrls.size === 0) return;

    let urlsToExport: string[];
    if (range === 'all') {
      urlsToExport = tocChapters.map((c) => c.url).filter((url) => cachedUrls.has(url));
    } else {
      const idx = tocChapters.findIndex((c) => c.url === chapterUrl);
      if (idx < 0) return;
      urlsToExport = tocChapters
        .slice(idx, idx + range)
        .map((c) => c.url)
        .filter((url) => cachedUrls.has(url));
    }

    const parts: BlobPart[] = [`《${chapter.bookTitle}》\n\n`];
    for (const url of urlsToExport) {
      const data = await getCachedChapter(url);
      if (!data) continue;
      const blockRules = useAppStore.getState().settings.blockRules;
      const processedContent = data.content
        .filter((p) => !isPhraseBlocked(p, blockRules))
        .map((p) => removeBlockedKeywords(p, blockRules));
      parts.push(`${data.title}\n\n${processedContent.join('\n')}\n\n\n`);
    }
    const blob = new Blob(parts, { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${chapter.bookTitle}${range === 'all' ? '' : `_${range}章`}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  }, [chapter, cachedUrls, tocChapters, chapterUrl]);

  // Auto reading logic
  const handleAutoReading = useCallback(() => {
    if (!autoReading) return;

    // Use requestAnimationFrame for smoother scrolling
    const baseSpeed = 50; // pixels per second
    const scrollSpeed = baseSpeed * autoReadingSpeed;
    const frameDuration = 1000 / 60; // ~16.67ms per frame
    const scrollAmountPerFrame = (scrollSpeed * frameDuration) / 1000;

    let lastTime = performance.now();

    const scroll = () => {
      if (!autoReading) return;

      const currentTime = performance.now();
      const elapsed = currentTime - lastTime;

      // Only scroll if enough time has passed
      if (elapsed >= frameDuration) {
        window.scrollBy(0, scrollAmountPerFrame);
        lastTime = currentTime;

        // Check if we've reached the end of the chapter
        const scrollHeight = document.documentElement.scrollHeight;
        const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
        const clientHeight = document.documentElement.clientHeight;

        if (scrollTop + clientHeight >= scrollHeight - 100) {
          // Reached near the end, navigate to next chapter if available
          if (chapter?.nextUrl) {
            navigateToChapter(chapter.nextUrl);
          } else {
            // No next chapter, stop auto reading
            setAutoReading(false);
          }
          return;
        }
      }

      // Continue scrolling
      autoReadingRef.current = requestAnimationFrame(scroll) as unknown as NodeJS.Timeout;
    };

    // Start scrolling
    autoReadingRef.current = requestAnimationFrame(scroll) as unknown as NodeJS.Timeout;
  }, [autoReading, autoReadingSpeed, chapter?.nextUrl, navigateToChapter]);

  const handleToggleAutoReading = useCallback(() => {
    setAutoReading((prev) => !prev);
  }, []);

  const handleAdjustAutoReadingSpeed = useCallback((speed: number) => {
    setAutoReadingSpeed(speed);
  }, []);

  // Restore scroll position once when chapter finishes loading.
  // Temporarily disables content-visibility so paragraphs have real height.
  // Also hides the page briefly to prevent a flash of the top content before
  // scroll restoration kicks in.
  useEffect(() => {
    if (!loading && chapterUrl && hasRestoredRef.current !== chapterUrl) {
      hasRestoredRef.current = chapterUrl;
      const saved = readingPositions[chapterUrl];
      if (saved && saved > 0) {
        const mainEl = mainRef.current;
        if (mainEl) {
          mainEl.classList.add('restoring-scroll');
          // Hide the page so the user doesn't see the top-of-page flash.
          mainEl.style.opacity = '0';
        }
        const timer = setTimeout(() => {
          window.scrollTo(0, saved);
          if (mainEl) {
            // Fade content back in after scroll is set.
            mainEl.style.transition = 'opacity 80ms ease-out';
            mainEl.style.opacity = '1';
            setTimeout(() => {
              mainEl.classList.remove('restoring-scroll');
              mainEl.style.transition = '';
              mainEl.style.opacity = '';
            }, 100);
          }
        }, 80);
        return () => {
          clearTimeout(timer);
          if (mainEl) {
            mainEl.classList.remove('restoring-scroll');
            mainEl.style.transition = '';
            mainEl.style.opacity = '';
          }
        };
      } else {
        window.scrollTo(0, 0);
      }
    }
  }, [loading, chapterUrl, readingPositions]);

  // Save scroll position on scroll (debounced, not throttled with RAF)
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const handleScroll = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        if (chapterUrl && window.scrollY > 0) {
          setReadingPosition(chapterUrl, window.scrollY);
        }
      }, 1000);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      clearTimeout(timeout);
    };
  }, [chapterUrl, setReadingPosition]);

  // Record reading time with setInterval (adds 1 min every minute)
  // On cleanup, flush any remaining elapsed minutes so short reads aren't lost.
  useEffect(() => {
    if (!chapterUrl || loading) return;
    readStartRef.current = Date.now();
    const interval = setInterval(() => {
      const dateKey = new Date().toISOString().slice(0, 10);
      addReadingTime(dateKey, 1);
      readStartRef.current = Date.now();
    }, 60000);
    return () => {
      clearInterval(interval);
      const elapsed = Date.now() - readStartRef.current;
      const minutes = Math.floor(elapsed / 60000);
      if (minutes > 0) {
        const dateKey = new Date().toISOString().slice(0, 10);
        addReadingTime(dateKey, minutes);
      }
    };
  }, [chapterUrl, loading, addReadingTime]);

  // Auto reading effect
  useEffect(() => {
    if (autoReading) {
      handleAutoReading();
    } else {
      if (autoReadingRef.current) {
        cancelAnimationFrame(autoReadingRef.current as unknown as number);
        autoReadingRef.current = null;
      }
    }
    return () => {
      if (autoReadingRef.current) {
        cancelAnimationFrame(autoReadingRef.current as unknown as number);
        autoReadingRef.current = null;
      }
    };
  }, [autoReading, autoReadingSpeed, chapter?.nextUrl, handleAutoReading]);

  // Apply reader CSS variables via ref to avoid inline styles
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    el.style.setProperty('--reader-font-size', `${fontSize}px`);
    el.style.setProperty('--reader-line-height', String(lineHeight));
    const fontMap: Record<FontFamily, string> = {
      sans: 'var(--font-sans)',
      serif: 'var(--font-serif)',
      kai: 'var(--font-kai)',
      fang: 'var(--font-fang)',
    };
    el.style.setProperty('--reader-font-family', fontMap[fontFamily]);
  }, [fontSize, fontFamily, lineHeight]);
  
  // Memoize book progress to avoid re-calculating on every render
  const bookProgress = useMemo(() => {
    if (tocChapters.length > 0 && chapterUrl) {
      const idx = tocChapters.findIndex((c) => c.url === chapterUrl);
      if (idx >= 0) {
        return {
          current: idx + 1,
          total: tocChapters.length,
          percent: (idx + 1) / tocChapters.length,
        };
      }
    }
    if (chapter?.tocUrl) {
      const item = shelf.find((s) => s.bookUrl === chapter.tocUrl);
      if (item?.totalChapters && (item.currentChapterIndex ?? -1) >= 0) {
        const idx = item.currentChapterIndex!;
        return {
          current: idx + 1,
          total: item.totalChapters,
          percent: (idx + 1) / item.totalChapters,
        };
      }
    }
    return null;
  }, [tocChapters, chapterUrl, chapter, shelf]);

  if (error && !chapter) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-4">
        <div className="text-center space-y-4">
          <p className="text-destructive text-sm">{error}</p>
          <button
            onClick={() => router.back()}
            className="text-sm text-muted-foreground hover:text-foreground underline underline-offset-4"
          >
            返回
          </button>
        </div>
      </main>
    );
  }

  return (
    <main
      ref={mainRef}
      className="min-h-screen relative bg-background"
      onClick={handleTap}
    >
      <ReaderHeader showControls={showControls} loading={loading} chapter={chapter} isOffline={isOffline} sourceId={sourceId} />
      <ReaderContent loading={loading} chapter={chapter} onNavigateChapter={navigateToChapter} />
      <ReaderControls
        showControls={showControls}
        bookProgress={bookProgress}
        chapter={chapter}
        tocChapters={tocChapters}
        loading={loading}
        downloadingCount={downloadingCount}
        autoReading={autoReading}
        autoReadingSpeed={autoReadingSpeed}
        onShowToc={() => setShowToc(true)}
        onNavigateChapter={navigateToChapter}
        onCacheCurrent={handleCacheCurrent}
        onCacheNext={handleCacheNext}
        onCacheAll={handleCacheAll}
        onExportTxt={handleExportTxt}
        onToggleAutoReading={handleToggleAutoReading}
        onAdjustAutoReadingSpeed={handleAdjustAutoReadingSpeed}
      />
      <TocDrawer
        showToc={showToc}
        onClose={() => setShowToc(false)}
        tocChapters={tocChapters}
        tocLoading={tocLoading}
        chapterUrl={chapterUrl}
        cachedUrls={cachedUrls}
        onChapterClick={handleTocChapterClick}
      />
    </main>
  );
}
