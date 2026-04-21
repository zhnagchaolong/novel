'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, BookOpen, Trash2 } from 'lucide-react';
import { SearchBar } from '@/components/search-bar';
import { BookCard } from '@/components/book-card';
import { useAppStore } from '@/lib/store';
import { encodeBase64Url } from '@/lib/codec';
import type { SearchResult } from '@/types';

export default function Home() {
  const router = useRouter();
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const history = useAppStore((state) => state.history);
  const removeFromHistory = useAppStore((state) => state.removeFromHistory);
  const clearHistory = useAppStore((state) => state.clearHistory);

  const handleSearch = useCallback(async (query: string) => {
    setLoading(true);
    setError(null);
    setSearched(true);

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || '搜索失败');
        setResults([]);
        return;
      }

      setResults(data.results || []);
    } catch (err) {
      setError('网络异常，请重试');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleBookClick = useCallback((book: SearchResult) => {
    router.push(`/book/${book.id}`);
  }, [router]);

  const hasHistory = history.length > 0;

  return (
    <main className="min-h-screen flex flex-col">
      {/* Hero / Search Section */}
      <section className="flex flex-col items-center justify-center px-4 pt-20 pb-10">
        <div className="text-center mb-8 space-y-2">
          <h1 className="text-3xl font-medium tracking-tight text-foreground">
            极简小说阅读器
          </h1>
          <p className="text-sm text-muted-foreground">
            回归纯粹阅读，远离广告纷扰
          </p>
        </div>

        <SearchBar onSearch={handleSearch} loading={loading} className="w-full max-w-lg" />

        {error && (
          <div className="mt-4 text-sm text-destructive bg-destructive/10 px-4 py-2 rounded-md">
            {error}
          </div>
        )}
      </section>

      {/* Results or History */}
      <section className="flex-1 px-4 pb-16 max-w-2xl mx-auto w-full">
        {searched && !loading && results.length === 0 && !error && (
          <div className="text-center py-16 text-muted-foreground text-sm">
            未找到相关书籍，请尝试其他关键词
          </div>
        )}

        {results.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                搜索结果 ({results.length})
              </h2>
              <button
                onClick={() => {
                  setResults([]);
                  setSearched(false);
                }}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                清除
              </button>
            </div>
            <div className="space-y-2">
              {results.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  onClick={handleBookClick}
                />
              ))}
            </div>
          </div>
        )}

        {!searched && hasHistory && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                最近阅读
              </h2>
              <button
                onClick={clearHistory}
                className="text-xs text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                清空
              </button>
            </div>
            <div className="space-y-2">
              {history.map((item) => (
                <button
                  key={item.bookUrl}
                  onClick={() => router.push(`/read/${encodeBase64Url(item.chapterUrl)}`)}
                  className="w-full text-left group flex items-start gap-3 p-3 rounded-lg bg-card hover:bg-accent transition-colors border border-border/40"
                >
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <h3 className="text-sm font-medium text-foreground truncate">
                      {item.bookTitle}
                    </h3>
                    <p className="text-xs text-muted-foreground truncate">
                      读至: {item.chapterTitle}
                    </p>
                    <p className="text-[10px] text-muted-foreground/60">
                      {item.author}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {!searched && !hasHistory && (
          <div className="text-center py-20 text-muted-foreground/50 text-sm">
            在上方搜索框输入书名，开始阅读之旅
          </div>
        )}
      </section>
    </main>
  );
}
