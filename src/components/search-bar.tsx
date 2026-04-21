'use client';

import { useState, useCallback } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface SearchBarProps {
  onSearch: (query: string) => void;
  loading?: boolean;
  className?: string;
  placeholder?: string;
}

export function SearchBar({
  onSearch,
  loading = false,
  className,
  placeholder = '搜索书名或作者...',
}: SearchBarProps) {
  const [query, setQuery] = useState('');

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = query.trim();
      if (trimmed && !loading) {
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

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        'relative flex items-center w-full max-w-xl mx-auto',
        className
      )}
    >
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
      <Input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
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
    </form>
  );
}
