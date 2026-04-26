import type { SearchResult, BookData, ChapterItem, ChapterData } from '@/types';
import { useAppStore } from '@/lib/store';
import type { SourceConfig } from '@/lib/source';

export interface SearchResponse {
  query: string;
  count: number;
  results: SearchResult[];
}

export interface BookResponse {
  bookData: BookData;
  chapters: ChapterItem[];
}

export type ChapterResponse = ChapterData;

class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public url?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function fetchJson<T>(
  url: string,
  options?: { retries?: number; timeout?: number }
): Promise<T> {
  const { retries = 1, timeout = 15000 } = options ?? {};

  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new ApiError(
          body.error || `请求失败: HTTP ${res.status}`,
          res.status,
          url
        );
      }

      return (await res.json()) as T;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof ApiError) throw err;

      const message =
        err instanceof Error && err.name === 'AbortError'
          ? '请求超时，请重试'
          : err instanceof Error
            ? err.message
            : '网络请求异常';

      lastError = new ApiError(message, undefined, url);

      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        continue;
      }
    }
  }

  throw lastError!;
}

function withSource(url: string, sourceId?: string): string {
  if (!sourceId) return url;
  const sep = url.includes('?') ? '&' : '?';
  let result = `${url}${sep}source=${encodeURIComponent(sourceId)}`;

  // Pass custom source config so server-side routes can use it
  const custom = useAppStore.getState().customSources.find((s) => s.id === sourceId);
  if (custom) {
    const sep2 = result.includes('?') ? '&' : '?';
    result += `${sep2}sourceConfig=${encodeURIComponent(JSON.stringify(custom))}`;
  }

  return result;
}

export const api = {
  search(q: string, sourceId?: string) {
    return fetchJson<SearchResponse>(
      withSource(`/api/search?q=${encodeURIComponent(q)}`, sourceId)
    );
  },

  book(url: string, sourceId?: string) {
    return fetchJson<BookResponse>(
      withSource(`/api/book?url=${encodeURIComponent(url)}`, sourceId)
    );
  },

  chapter(url: string, sourceId?: string) {
    return fetchJson<ChapterResponse>(
      withSource(`/api/chapter?url=${encodeURIComponent(url)}`, sourceId)
    );
  },
};
