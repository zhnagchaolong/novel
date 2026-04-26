'use client';

import { memo, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ChapterData } from '@/types';
import { useAppStore } from '@/lib/store';
import { isPhraseBlocked, removeBlockedKeywords } from '@/lib/reader-utils';

interface ReaderContentProps {
  loading: boolean;
  chapter: ChapterData | null;
  onNavigateChapter: (url: string | null) => void;
}

export const ReaderContent = memo(function ReaderContent({
  loading,
  chapter,
  onNavigateChapter,
}: ReaderContentProps) {
  const blockRules = useAppStore((state) => state.settings.blockRules);
  
  // Memoize processed content to avoid recalculating on every render
  const processedContent = useMemo(() => {
    if (!chapter?.content) return [];
    return chapter.content
      .filter((p) => !isPhraseBlocked(p, blockRules))
      .map((paragraph) => removeBlockedKeywords(paragraph, blockRules));
  }, [chapter?.content, blockRules]);
  
  return (
    <article className="reader-container reader-text py-16 px-5 sm:px-8">
      {loading ? (
        <div className="space-y-6 py-8">
          <div className="h-6 w-2/3 bg-muted rounded animate-pulse mx-auto" />
          <div className="space-y-4">
            {['w-[72%]','w-[85%]','w-[68%]','w-[90%]','w-[75%]','w-[88%]','w-[70%]','w-[82%]','w-[77%]','w-[93%]','w-[65%]','w-[80%]'].map((w, i) => (
              <div key={i} className={`h-4 bg-muted rounded animate-pulse ${w}`} />
            ))}
          </div>
        </div>
      ) : (
        <>
          <h1 className="text-xl font-medium text-foreground text-center mb-10">
            {chapter?.title}
          </h1>
          <div className="space-y-0">
            {processedContent.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
          {/* Chapter Navigation at bottom of content */}
          <div className="mt-16 flex items-center justify-between border-t border-border/40 pt-6">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onNavigateChapter(chapter?.prevUrl ?? null);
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
                onNavigateChapter(chapter?.nextUrl ?? null);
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
  );
});
