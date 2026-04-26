'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { X, Loader2, Search } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getCachedChapter } from '@/lib/chapter-cache';
import type { ChapterItem } from '@/types';

interface TocDrawerProps {
  showToc: boolean;
  onClose: () => void;
  tocChapters: ChapterItem[];
  tocLoading: boolean;
  chapterUrl: string;
  cachedUrls: Set<string>;
  onChapterClick: (item: ChapterItem) => void;
}

export function TocDrawer({
  showToc,
  onClose,
  tocChapters,
  tocLoading,
  chapterUrl,
  cachedUrls,
  onChapterClick,
}: TocDrawerProps) {
  const activeRef = useRef<HTMLButtonElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ item: ChapterItem; snippet: string }[]>([]);
  const [searching, setSearching] = useState(false);

  // Auto-scroll to active chapter when drawer opens
  useEffect(() => {
    if (showToc && tocChapters.length > 0 && chapterUrl) {
      const timer = setTimeout(() => {
        if (activeRef.current) {
          // Use 'auto' to avoid the jarring long scroll animation when the
          // drawer opens on a new chapter (especially for books with many chapters).
          activeRef.current.scrollIntoView({ behavior: 'auto', block: 'center' });
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [showToc, tocChapters.length, chapterUrl]);

  const handleSearch = useCallback(async () => {
    const query = searchQuery.trim();
    if (!query || cachedUrls.size === 0) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    const results: { item: ChapterItem; snippet: string }[] = [];
    for (const url of Array.from(cachedUrls)) {
      const chapter = await getCachedChapter(url);
      if (!chapter) continue;
      const fullText = chapter.title + ' ' + chapter.content.join('');
      if (fullText.includes(query)) {
        const item = tocChapters.find((c) => c.url === url);
        if (item) {
          const idx = fullText.indexOf(query);
          const snippet = fullText.slice(Math.max(0, idx - 15), idx + query.length + 15);
          results.push({ item, snippet: snippet.replace(query, `「${query}」`) });
        }
      }
    }
    setSearchResults(results);
    setSearching(false);
  }, [searchQuery, cachedUrls, tocChapters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleSearch();
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, handleSearch]);

  const displayChapters = searchQuery.trim() && searchResults.length > 0
    ? searchResults.map((r) => r.item)
    : tocChapters;

  return (
    <>
      {/* Overlay */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 ${
          showToc ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      >
        <div className="absolute inset-0 bg-black/20 backdrop-blur-[1px]" />
      </div>

      {/* Drawer */}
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
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-accent transition-colors"
              aria-label="关闭目录"
            >
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>

          {/* Search within cached chapters */}
          {cachedUrls.size > 0 && (
            <div className="px-3 py-2 border-b border-border/40">
              <div className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  placeholder="搜索已缓存章节..."
                  className="flex-1 h-7 text-xs bg-transparent focus-visible:outline-none placeholder:text-muted-foreground/50"
                />
                {searchQuery && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSearchQuery('');
                      setSearchResults([]);
                    }}
                    className="p-0.5 rounded hover:bg-accent text-muted-foreground"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex-1 overflow-hidden">
            {tocLoading ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
              </div>
            ) : displayChapters.length > 0 ? (
              <ScrollArea className="h-full">
                <div className="p-2 space-y-0.5">
                  {searchQuery.trim() && searchResults.length > 0
                    ? searchResults.map(({ item, snippet }) => {
                        const isActive = item.url === chapterUrl;
                        return (
                          <button
                            key={item.id}
                            ref={isActive ? activeRef : undefined}
                            onClick={() => onChapterClick(item)}
                            className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                              isActive
                                ? 'bg-primary/10 text-primary font-medium'
                                : 'text-foreground hover:bg-accent hover:text-foreground'
                            }`}
                          >
                            <div className="truncate">{item.title}</div>
                            <div className="text-[10px] text-muted-foreground truncate mt-0.5">
                              {snippet}
                            </div>
                          </button>
                        );
                      })
                    : tocChapters.map((item) => {
                        const isActive = item.url === chapterUrl;
                        const isCached = cachedUrls.has(item.url);
                        return (
                          <button
                            key={item.id}
                            ref={isActive ? activeRef : undefined}
                            onClick={() => onChapterClick(item)}
                            className={`w-full text-left px-3 py-2.5 rounded-md text-sm transition-colors flex items-center gap-2 ${
                              isActive
                                ? 'bg-primary/10 text-primary font-medium'
                                : isCached
                                  ? 'text-foreground hover:bg-accent hover:text-foreground'
                                  : 'text-foreground/50 hover:bg-accent hover:text-foreground'
                            }`}
                          >
                            {isCached && !isActive && (
                              <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                            )}
                            <span className={isCached && !isActive ? 'font-medium' : ''}>
                              {item.title}
                            </span>
                          </button>
                        );
                      })}
                </div>
              </ScrollArea>
            ) : (
              <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                {searchQuery.trim() ? '未找到匹配内容' : '暂无目录数据'}
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
