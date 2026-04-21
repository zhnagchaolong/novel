'use client';

import { Sun, Moon, Coffee } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppStore, type Theme } from '@/lib/store';

interface ThemeToggleProps {
  size?: 'sm' | 'md';
  className?: string;
}

const THEMES: { key: Theme; icon: typeof Sun; label: string }[] = [
  { key: 'light', icon: Sun, label: '浅色' },
  { key: 'sepia', icon: Coffee, label: '护眼' },
  { key: 'dark', icon: Moon, label: '深色' },
];

export function ThemeToggle({ size = 'md', className }: ThemeToggleProps) {
  const theme = useAppStore((state) => state.settings.theme);
  const setTheme = useAppStore((state) => state.setTheme);

  const btnSize = size === 'sm' ? 'p-1.5' : 'p-2';
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {THEMES.map(({ key, icon: Icon, label }) => (
        <button
          key={key}
          onClick={() => setTheme(key)}
          className={cn(
            btnSize,
            'rounded-md transition-colors',
            theme === key
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:bg-border'
          )}
          aria-label={label}
          title={label}
        >
          <Icon className={iconSize} />
        </button>
      ))}
    </div>
  );
}
