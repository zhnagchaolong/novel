'use client';

import { BookOpen, User, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { proxyImage } from '@/lib/image-proxy';
import type { SearchResult } from '@/types';

interface BookCardProps {
  book: SearchResult;
  onClick?: (book: SearchResult) => void;
  className?: string;
}

export function BookCard({ book, onClick, className }: BookCardProps) {
  return (
    <button
      onClick={() => onClick?.(book)}
      className={cn(
        'w-full text-left group flex items-start gap-4 p-4 rounded-lg',
        'bg-card hover:bg-accent transition-colors duration-200',
        'border border-border/40 hover:border-border',
        className
      )}
    >
      <div className="shrink-0 w-12 h-16 rounded bg-muted flex items-center justify-center overflow-hidden">
        {book.cover ? (
          <img
            src={proxyImage(book.cover)}
            alt={book.title}
            className="w-full h-full object-cover"
            loading="lazy"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <BookOpen className="w-5 h-5 text-muted-foreground/50" />
        )}
      </div>
      <div className="flex-1 min-w-0 space-y-1">
        <h3 className="font-medium text-foreground truncate group-hover:text-primary transition-colors">
          {book.title}
        </h3>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <User className="w-3 h-3" />
          <span>{book.author || '未知作者'}</span>
        </div>
        <p className="text-xs text-muted-foreground/80 truncate">
          最新: {book.latestChapter || '暂无'}
        </p>
      </div>
      <ChevronRight className="w-4 h-4 text-muted-foreground/40 shrink-0 self-center group-hover:text-muted-foreground transition-colors" />
    </button>
  );
}
