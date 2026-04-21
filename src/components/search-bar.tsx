'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Search, X, Loader2, Clock, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface SearchBarProps {
  onSearch: (query: string) => void;
  loading?: boolean;
  className?: string;
  placeholder?: string;
  history?: string[];
  onRemoveHistory?: (query: string) => void;
  onClearHistory?: () => void;
}

export function SearchBar({
  onSearch,
  loading = false,
  className,
  placeholder = '搜索书名或作者...',
  history = [],
  onRemoveHistory,
  onClearHistory,
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const wrapperRef = useRef<HTMLFormElement>(null);

  // Click outside to close history dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowHistory(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = query.trim();
      if (trimmed && !loading) {
        setShowHistory(false);
        onSearch(trimmed);
      }
    },
    [query, loading, onSearch]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        handleSubmit(e);
      }
    },
    [handleSubmit]
  );

  const handleHistoryClick = useCallback(
    (item: string) => {
      setQuery(item);
      setShowHistory(false);
      onSearch(item);
    },
    [onSearch]
  );

  const hasHistory = history.length > 0;
  const showDropdown = showHistory && hasHistory && !loading;

  return (
    <form
      ref={wrapperRef}
      onSubmit={handleSubmit}
      className={cn('relative w-full max-w-xl mx-auto', className)}
    >
      <div className="relative flex items-center">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <Input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setShowHistory(true)}
          placeholder={placeholder}
          className="pl-10 pr-10 h-11 bg-popover border-border/60 rounded-full text-foreground placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-ring transition-shadow"
          disabled={loading}
          autoComplete="off"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
            }}
            className="absolute right-11 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-muted transition-colors"
            aria-label="清除"
          >
            <X className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
        )}
        <button
          type="submit"
          disabled={loading || !query.trim()}
          aria-label="搜索"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-primary text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* History Dropdown */}
      {showDropdown && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-popover border border-border/40 rounded-xl shadow-lg overflow-hidden z-50">
          <div className="flex items-center justify-between px-3 py-2 border-b border-border/40">
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" />
              搜索历史
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClearHistory?.();
              }}
              className="text-[10px] text-muted-foreground hover:text-destructive transition-colors flex items-center gap-0.5"
            >
              <Trash2 className="w-3 h-3" />
              清空
            </button>
          </div>
          <div className="max-h-48 overflow-y-auto py-1">
            {history.map((item) => (
              <div
                key={item}
                className="group flex items-center justify-between px-3 py-2 hover:bg-accent cursor-pointer transition-colors"
                onClick={() => handleHistoryClick(item)}
              >
                <span className="text-sm text-foreground truncate">{item}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveHistory?.(item);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 hover:text-destructive transition-all"
                  aria-label={`删除 ${item}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
