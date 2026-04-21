'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, User, BookOpen } from 'lucide-react';
import { decodeBase64Url } from '@/lib/codec';
import { Skeleton } from '@/components/ui/skeleton';
import { ChapterList } from '@/components/chapter-list';
import type { BookData, ChapterItem } from '@/types';

interface BookPageProps {
  params: Promise<{ id: string }>;
}

export default function BookPage({ params }: BookPageProps) {
  const router = useRouter();
  const [bookUrl, setBookUrl] = useState<string>('');
  const [bookData, setBookData] = useState<BookData | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    params.then(({ id }) => {
      try {
        const decoded = decodeBase64Url(id);
        setBookUrl(decoded);
      } catch {
        setError('无效的书籍链接');
        setLoading(false);
      }
    });
  }, [params]);

  useEffect(() => {
    if (!bookUrl) return;

    async function fetchBook() {
      try {
        const res = await fetch(`/api/book?url=${encodeURIComponent(bookUrl)}`);
        const data = await res.json();

        if (!res.ok) {
          setError(data.error || '获取书籍失败');
          return;
        }

        setBookData(data.bookData);
        setChapters(data.chapters);
      } catch {
        setError('网络异常，请重试');
      } finally {
        setLoading(false);
      }
    }

    fetchBook();
  }, [bookUrl]);

  const handleChapterClick = useCallback(
    (chapter: ChapterItem) => {
      router.push(`/read/${chapter.id}`);
    },
    [router]
  );

  const handleBack = useCallback(() => {
    router.back();
  }, [router]);

  if (error) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-4">
        <div className="text-center space-y-4">
          <p className="text-destructive text-sm">{error}</p>
          <button
            onClick={handleBack}
            className="text-sm text-muted-foreground hover:text-foreground underline underline-offset-4"
          >
            返回首页
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b border-border/40">
        <div className="max-w-3xl mx-auto px-4 h-12 flex items-center gap-3">
          <button
            onClick={handleBack}
            className="p-1.5 rounded-md hover:bg-accent transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-muted-foreground" />
          </button>
          <span className="text-sm font-medium text-foreground truncate">
            {loading ? '加载中...' : bookData?.title}
          </span>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Book Info */}
        <section className="flex gap-4">
          <div className="shrink-0 w-20 h-28 rounded-lg bg-muted flex items-center justify-center">
            {loading ? (
              <Skeleton className="w-full h-full rounded-lg" />
            ) : (
              <BookOpen className="w-8 h-8 text-muted-foreground/30" />
            )}
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            {loading ? (
              <>
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-16 w-full" />
              </>
            ) : (
              <>
                <h1 className="text-lg font-medium text-foreground">
                  {bookData?.title}
                </h1>
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <User className="w-3.5 h-3.5" />
                  <span>{bookData?.author || '未知作者'}</span>
                </div>
                <p className="text-sm text-muted-foreground/80 leading-relaxed line-clamp-4">
                  {bookData?.intro || '暂无简介'}
                </p>
              </>
            )}
          </div>
        </section>

        {/* Chapter List */}
        <section>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <ChapterList
              chapters={chapters}
              onChapterClick={handleChapterClick}
            />
          )}
        </section>
      </div>
    </main>
  );
}
