/**
 * API Client — typed wrappers for backend API routes.
 */

import { SearchResult, BookData, ChapterItem, ChapterData } from '@/types';

const API_BASE = '';

async function get<T>(path: string, params: Record<string, string>): Promise<T> {
  const qs = new URLSearchParams(params).toString();
  const url = `${API_BASE}${path}?${qs}`;
  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  /** Fetch a chapter's content (title + paragraphs) */
  chapter(url: string, source: string): Promise<ChapterData> {
    return get<ChapterData>('/api/chapter', { url, source });
  },

  /** Fetch a book's chapter list (TOC) */
  book(url: string, source: string): Promise<{ bookData: BookData; chapters: ChapterItem[] }> {
    return get('/api/book', { url, source });
  },

  /** Search for books across sources */
  search(query: string, source: string, page?: number): Promise<{ results: SearchResult[]; hasMore: boolean }> {
    const params: Record<string, string> = { q: query, source };
    if (page && page > 1) params.page = String(page);
    return get('/api/search', params);
  },
};
