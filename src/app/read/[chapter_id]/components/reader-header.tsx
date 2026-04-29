'use client';

import { ArrowLeft, Home } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { memo } from 'react';
import { encodeBase64Url } from '@/lib/codec';
import type { ChapterData } from '@/types';

interface ReaderHeaderProps {
  showControls: boolean;
  loading: boolean;
  chapter: ChapterData | null;
  isOffline: boolean;
  sourceId?: string;
}

export const ReaderHeader = memo(function ReaderHeader({ showControls, loading, chapter, isOffline, sourceId }: ReaderHeaderProps) {
  const router = useRouter();

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 bg-background/95 border-b border-border/40 transition-transform duration-300 ease-out safe-area-top ${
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
                const sourceParam = sourceId ? `?source=${encodeURIComponent(sourceId)}` : '';
                router.push(`/book/${encodeBase64Url(chapter.tocUrl)}${sourceParam}`);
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
            {isOffline && (
              <span className="ml-1.5 text-[10px] px-1 py-0.5 rounded bg-muted text-muted-foreground align-middle">
                已缓存
              </span>
            )}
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
  );
});
