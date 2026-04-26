'use client';

import { useState, useMemo, useEffect } from 'react';
import { ChevronDown, ChevronUp, List } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { ChapterItem } from '@/types';

interface ChapterListProps {
  chapters: ChapterItem[];
  currentChapterUrl?: string;
  onChapterClick?: (chapter: ChapterItem) => void;
  cachedChapterUrls?: string[];
}

const PAGE_SIZE = 100;

export function ChapterList({
  chapters,
  currentChapterUrl,
  onChapterClick,
  cachedChapterUrls = [],
}: ChapterListProps) {
  const [expanded, setExpanded] = useState(false);
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [chapters]);

  const totalPages = Math.ceil(chapters.length / PAGE_SIZE);

  const currentPageChapters = useMemo(() => {
    const start = page * PAGE_SIZE;
    return chapters.slice(start, start + PAGE_SIZE);
  }, [chapters, page]);

  if (chapters.length === 0) {
    return (
      <div className="text-sm text-muted-foreground py-4 text-center">
        暂无章节数据
      </div>
    );
  }

  return (
    <div className="border border-border/40 rounded-lg bg-card overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-accent/50 transition-colors"
      >
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <List className="w-4 h-4 text-muted-foreground" />
          <span>章节目录</span>
          <span className="text-xs text-muted-foreground font-normal">
            ({chapters.length} 章)
          </span>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-border/40">
          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center gap-1 px-4 py-2 border-b border-border/40 overflow-x-auto">
              {Array.from({ length: totalPages }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => setPage(i)}
                  className={cn(
                    'px-2.5 py-1 text-xs rounded-md transition-colors shrink-0',
                    page === i
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-accent'
                  )}
                >
                  {i * PAGE_SIZE + 1}-{Math.min((i + 1) * PAGE_SIZE, chapters.length)}
                </button>
              ))}
            </div>
          )}

          <ScrollArea className="h-[50vh]">
            <div className="p-2 space-y-0.5">
              {currentPageChapters.map((chapter) => {
                const isActive = chapter.url === currentChapterUrl;
                const isCached = cachedChapterUrls.includes(chapter.url);
                return (
                  <button
                    key={chapter.id}
                    onClick={() => onChapterClick?.(chapter)}
                    className={cn(
                      'w-full text-left px-3 py-2 rounded-md text-sm transition-colors flex items-center gap-2',
                      isActive
                        ? 'bg-primary/10 text-primary font-medium'
                        : isCached
                          ? 'text-foreground hover:bg-accent hover:text-foreground'
                          : 'text-foreground/50 hover:bg-accent hover:text-foreground'
                    )}
                  >
                    {isCached && !isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                    )}
                    <span className={cn(isCached && !isActive && 'font-medium')}>
                      {chapter.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}
