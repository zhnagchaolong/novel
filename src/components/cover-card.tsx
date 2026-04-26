'use client';

import { BookOpen, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { proxyImage } from '@/lib/image-proxy';

interface CoverCardProps {
  cover?: string;
  title: string;
  subtitle: string;
  badge?: string;
  progressText?: string;
  onClick: () => void;
  managing?: boolean;
  selected?: boolean;
  className?: string;
}

export function CoverCard({
  cover,
  title,
  subtitle,
  badge,
  progressText,
  onClick,
  managing,
  selected,
  className,
}: CoverCardProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'group relative flex flex-col gap-2 text-left rounded-lg transition-colors w-full min-w-0',
        managing && 'cursor-pointer',
        !managing && 'cursor-pointer',
        selected ? 'ring-2 ring-primary ring-offset-1' : 'hover:bg-accent/50',
        className
      )}
    >
      {/* Selection indicator */}
      {managing && (
        <div
          className={cn(
            'absolute -top-1.5 -right-1.5 z-10 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors',
            selected
              ? 'bg-primary border-primary'
              : 'bg-background border-muted-foreground/30'
          )}
        >
          {selected && <Check className="w-3 h-3 text-primary-foreground" />}
        </div>
      )}

      {/* Cover */}
      <div className="relative w-full aspect-[3/4] rounded-lg bg-muted overflow-hidden shadow-sm">
        {cover ? (
          <img
            src={proxyImage(cover)}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <BookOpen className="w-8 h-8 text-muted-foreground/30" />
          </div>
        )}

        {/* Badge */}
        {badge && (
          <span className="absolute top-1.5 right-1.5 text-[10px] px-1.5 py-0.5 rounded bg-primary/90 text-primary-foreground font-medium">
            {badge}
          </span>
        )}
      </div>

      {/* Info */}
      <div className="min-w-0 px-0.5">
        <h3 className="text-xs font-medium text-foreground truncate leading-tight">
          {title}
        </h3>
        <p className="text-[11px] text-muted-foreground truncate mt-0.5">
          {subtitle}
        </p>
        {progressText && (
          <p className="text-[10px] text-muted-foreground/70 truncate mt-0.5">
            {progressText}
          </p>
        )}
      </div>
    </button>
  );
}
