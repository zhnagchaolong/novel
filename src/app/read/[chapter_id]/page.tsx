'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Home,
  ChevronLeft,
  ChevronRight,
  List,
  Type,
  Sun,
  Moon,
  Coffee,
  Minus,
  Plus,
  X,
  Loader2,
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { encodeBase64Url, decodeBase64Url } from '@/lib/codec';
import { useAppStore } from '@/lib/store';
import type { ChapterData, ChapterItem } from '@/types';

// L1 runtime chapter cache — destroyed on page reload, 0ms hit for pre-fetched chapters
const l1ChapterCache = new Map<string, ChapterData>();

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

  const settings = useAppStore((state) => state.settings);
  const setTheme = useAppStore((state) => state.setTheme);
  const setFontSize = useAppStore((state) => state.setFontSize);
  const setFontFamily = useAppStore((state) => state.setFontFamily);
  const setLineHeight = useAppStore((state) => state.setLineHeight);
  const addToHistory = useAppStore((state) => state.addToHistory);
  const updateHistoryAuthor = useAppStore((state) => state.updateHistoryAuthor);
  const shelf = useAppStore((state) => state.shelf);
  const updateShelfProgress = useAppStore((state) => state.updateShelfProgress);

  const mainRef = useRef<HTMLElement>(null);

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

    async function fetchChapter(targetUrl: string) {
      // 1. L1 cache hit — instant render
      if (l1ChapterCache.has(targetUrl)) {
        const cached = l1ChapterCache.get(targetUrl)!;
        setChapter(cached);
        setLoading(false);
        return cached;
      }

      setLoading(true);
      setError(null);

      try {
        const res = await fetch(`/api/chapter?url=${encodeURIComponent(targetUrl)}`);
        const data = await res.json();

        if (!res.ok) {
          setError(data.error || '获取章节失败');
          return null;
        }

        setChapter(data);
        return data;
      } catch {
        setError('网络异常，请重试');
        return null;
      } finally {
        setLoading(false);
      }
    }

    let isSubscribed = true;

    fetchChapter(chapterUrl).then((data) => {
      if (!isSubscribed || !data) return;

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
          fetch(`/api/book?url=${encodeURIComponent(tocUrl)}`)
            .then((res) => res.json())
            .then((bookData) => {
              const author = bookData.bookData?.author || '';
              if (author) store.updateHistoryAuthor(tocUrl, author);
              if (bookData.chapters) {
                const idx = bookData.chapters.findIndex(
                  (c: ChapterItem) => c.url === data.url
                );
                store.updateShelfProgress(tocUrl, {
                  totalChapters: bookData.chapters.length,
                  currentChapterUrl: data.url,
                  currentChapterTitle: data.title,
                  currentChapterIndex: idx >= 0 ? idx : undefined,
                });
              }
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
          fetch(`/api/chapter?url=${encodeURIComponent(data.nextUrl!)}`)
            .then((r) => r.json())
            .then((prefetchData) => {
              if (prefetchData && !prefetchData.error) {
                l1ChapterCache.set(data.nextUrl!, prefetchData);
              }
            })
            .catch(() => {
              // Silently fail
            });
        };

        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(doPrefetch, { timeout: 2000 });
        } else {
          setTimeout(doPrefetch, 500);
        }
      }
    });

    window.scrollTo(0, 0);

    return () => {
      isSubscribed = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterUrl]);

  // Fetch TOC when drawer opens
  useEffect(() => {
    if (!showToc || !chapter?.tocUrl || tocChapters.length > 0) return;

    const tocUrl = chapter.tocUrl;

    async function fetchToc() {
      setTocLoading(true);
      try {
        const res = await fetch(`/api/book?url=${encodeURIComponent(tocUrl)}`);
        const data = await res.json();
        if (res.ok && data.chapters) {
          setTocChapters(data.chapters);
        }
      } catch {
        // Silently fail for TOC
      } finally {
        setTocLoading(false);
      }
    }

    fetchToc();
  }, [showToc, chapter?.tocUrl, tocChapters.length]);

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
      setShowControls(false);
      const id = encodeBase64Url(url);
      router.push(`/read/${id}`);
    },
    [router]
  );

  const handleTocChapterClick = useCallback(
    (item: ChapterItem) => {
      setShowToc(false);
      setShowControls(false);
      navigateToChapter(item.url);
    },
    [navigateToChapter]
  );

  // Apply reader CSS variables via ref to avoid inline styles
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    el.style.setProperty('--reader-font-size', `${settings.fontSize}px`);
    el.style.setProperty('--reader-line-height', String(settings.lineHeight));
    el.style.setProperty(
      '--reader-font-family',
      settings.fontFamily === 'serif' ? 'var(--font-serif)' : 'var(--font-sans)'
    );
  }, [settings]);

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
      className="min-h-screen relative bg-background transition-colors duration-300"
      onClick={handleTap}
    >
      {/* === Header === */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border/40 transition-transform duration-300 ease-out safe-area-top ${
          showControls ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="max-w-[800px] mx-auto px-4 h-12 flex items-center justify-between gap-3">
          <button
            onClick={(e) => {
              e.stopPropagation();
              router.back();
            }}
            className="p-2 -ml-2 rounded-md hover:bg-accent transition-colors"
            aria-label="返回"
          >
            <ArrowLeft className="w-4 h-4 text-muted-foreground" />
          </button>
          <div className="flex-1 min-w-0 text-center">
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (chapter?.tocUrl) {
                  router.push(`/book/${encodeBase64Url(chapter.tocUrl)}`);
                }
              }}
              className="text-xs text-muted-foreground truncate hover:text-primary transition-colors block w-full"
              aria-label="进入书籍详情"
              title="进入书籍详情"
            >
              {chapter?.bookTitle}
            </button>
            <p className="text-sm font-medium text-foreground truncate">
              {loading ? '加载中...' : chapter?.title}
            </p>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              router.push('/');
            }}
            className="p-2 -mr-2 rounded-md hover:bg-accent transition-colors"
            aria-label="返回首页"
          >
            <Home className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
      </header>

      {/* === Reading Content === */}
      <article className="reader-container reader-text py-16 px-5 sm:px-8">
        {loading ? (
          <div className="space-y-6 py-8">
            <div className="h-6 w-2/3 bg-muted rounded animate-pulse mx-auto" />
            <div className="space-y-4">
              {['w-[72%]','w-[85%]','w-[68%]','w-[90%]','w-[75%]','w-[88%]','w-[70%]','w-[82%]','w-[77%]','w-[93%]','w-[65%]','w-[80%]'].map((w, i) => (
                <div
                  key={i}
                  className={`h-4 bg-muted rounded animate-pulse ${w}`}
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            <h1 className="text-xl font-medium text-foreground text-center mb-10">
              {chapter?.title}
            </h1>
            <div className="space-y-0">
              {chapter?.content.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
            {/* Chapter Navigation at bottom of content */}
            <div className="mt-16 flex items-center justify-between border-t border-border/40 pt-6">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigateToChapter(chapter?.prevUrl ?? null);
                }}
                disabled={!chapter?.prevUrl}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                上一章
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigateToChapter(chapter?.nextUrl ?? null);
                }}
                disabled={!chapter?.nextUrl}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                下一章
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </article>

      {/* === Footer Controls === */}
      <footer
        className={`fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-sm border-t border-border/40 transition-transform duration-300 ease-out safe-area-bottom ${
          showControls ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="max-w-[800px] mx-auto px-4 py-3 space-y-3">
          {/* Top row: TOC + Chapter nav */}
          <div className="flex items-center justify-between">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowToc(true);
              }}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1.5 rounded-md hover:bg-accent"
            >
              <List className="w-4 h-4" />
              目录
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigateToChapter(chapter?.prevUrl ?? null);
                }}
                disabled={!chapter?.prevUrl || loading}
                className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-md bg-muted hover:bg-border disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                上一章
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigateToChapter(chapter?.nextUrl ?? null);
                }}
                disabled={!chapter?.nextUrl || loading}
                className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-md bg-muted hover:bg-border disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                下一章
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Bottom row: Font + Theme controls */}
          <div className="flex items-center justify-between gap-4">
            {/* Font size */}
            <div className="flex items-center gap-2">
              <Type className="w-3.5 h-3.5 text-muted-foreground" />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setFontSize(Math.max(12, settings.fontSize - 2));
                }}
                className="p-1.5 rounded-md bg-muted hover:bg-border transition-colors"
                aria-label="减小字号"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-xs text-muted-foreground w-6 text-center">
                {settings.fontSize}
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setFontSize(Math.min(32, settings.fontSize + 2));
                }}
                className="p-1.5 rounded-md bg-muted hover:bg-border transition-colors"
                aria-label="增大字号"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            {/* Font family */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setFontFamily(settings.fontFamily === 'serif' ? 'sans' : 'serif');
              }}
              className="text-xs px-2 py-1 rounded-md bg-muted hover:bg-border text-muted-foreground hover:text-foreground transition-colors"
            >
              {settings.fontFamily === 'serif' ? '宋体' : '黑体'}
            </button>

            {/* Line height */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-muted-foreground">行高</span>
              {[1.6, 1.8, 2.0].map((h) => (
                <button
                  key={h}
                  onClick={(e) => {
                    e.stopPropagation();
                    setLineHeight(h);
                  }}
                  className={`text-[10px] px-1.5 py-0.5 rounded transition-colors ${
                    settings.lineHeight === h
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-border'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>

            {/* Theme toggle */}
            <div className="flex items-center gap-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setTheme('light');
                }}
                className={`p-1.5 rounded-md transition-colors ${
                  settings.theme === 'light'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-accent'
                }`}
                title="浅色"
              >
                <Sun className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setTheme('sepia');
                }}
                className={`p-1.5 rounded-md transition-colors ${
                  settings.theme === 'sepia'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-accent'
                }`}
                title="护眼"
              >
                <Coffee className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setTheme('dark');
                }}
                className={`p-1.5 rounded-md transition-colors ${
                  settings.theme === 'dark'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-accent'
                }`}
                title="深色"
              >
                <Moon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* === TOC Drawer === */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 ${
          showToc ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={(e) => {
          e.stopPropagation();
          setShowToc(false);
        }}
      >
        <div className="absolute inset-0 bg-black/20 backdrop-blur-[1px]" />
      </div>

      <aside
        className={`fixed top-0 left-0 bottom-0 z-50 w-[85vw] max-w-sm bg-background border-r border-border/40 shadow-2xl transition-transform duration-300 ease-out ${
          showToc ? 'translate-x-0' : '-translate-x-full'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between px-4 h-12 border-b border-border/40 shrink-0">
            <h2 className="text-sm font-medium text-foreground">章节目录</h2>
            <button
              onClick={() => setShowToc(false)}
              className="p-1.5 rounded-md hover:bg-accent transition-colors"
              aria-label="关闭目录"
            >
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>

          <div className="flex-1 overflow-hidden">
            {tocLoading ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
              </div>
            ) : tocChapters.length > 0 ? (
              <ScrollArea className="h-full">
                <div className="p-2 space-y-0.5">
                  {tocChapters.map((item) => {
                    const isActive = item.url === chapterUrl;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleTocChapterClick(item)}
                        className={`w-full text-left px-3 py-2.5 rounded-md text-sm transition-colors ${
                          isActive
                            ? 'bg-primary/10 text-primary font-medium'
                            : 'text-foreground/80 hover:bg-accent hover:text-foreground'
                        }`}
                      >
                        {item.title}
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
            ) : (
              <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                暂无目录数据
              </div>
            )}
          </div>
        </div>
      </aside>
    </main>
  );
}
