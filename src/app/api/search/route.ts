import { NextRequest, NextResponse } from 'next/server';
import { fetchHtml, loadCheerio } from '@/lib/fetcher';
import { encodeBase64Url } from '@/lib/codec';
import { getSource, registerCustomSource } from '@/lib/source';
import type { SourceConfig } from '@/lib/source';
import { deriveCoverUrl } from '@/lib/cover';
import type { SearchResult } from '@/types';

export { type SearchResult };

function normalizeUrl(url: string, base: string): string {
  if (!url.startsWith('http')) {
    return new URL(url, base).href;
  }
  const domain = base.replace(/^https?:\/\//, '');
  return url
    .replace(new RegExp(`^http://www\\.${domain.replace(/\./g, '\\.')}`), base)
    .replace(new RegExp(`^http://\\.${domain.replace(/\./g, '\\.')}`), base)
    .replace(new RegExp(`^https://www\\.${domain.replace(/\./g, '\\.')}`), base);
}

function extractCoverFromRow(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  $row: any,
  source: SourceConfig
): string | undefined {
  const selectors = [source.selectors.searchResultCover, 'img'].filter(Boolean);
  for (const sel of selectors) {
    const $img = $row.find(sel).first();
    const src = $img.attr('src') || $img.attr('data-src') || $img.attr('data-original');
    if (src && src.trim() && !src.startsWith('data:')) {
      return normalizeUrl(src.trim(), source.base);
    }
  }
  return undefined;
}

function extractSearchResult(
  $: ReturnType<typeof loadCheerio>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  $row: any,
  source: SourceConfig
): SearchResult | null {
  const s = source.selectors;

  // Title & URL
  const titleEl = s.searchResultTitle ? $row.find(s.searchResultTitle).first() : $row.find('a').first();
  let title = titleEl.text().trim();
  const url = normalizeUrl(
    (s.searchResultUrl ? $row.find(s.searchResultUrl).first().attr('href') : titleEl.attr('href')) || '',
    source.base
  );

  if (!title || !url) return null;

  // Strip category prefix like "[网游]书名"
  title = title.replace(/^\[.+?\]\s*/, '');

  // Author
  let author = '';
  if (s.searchResultAuthor) {
    const authorEls = $row.find(s.searchResultAuthor);
    authorEls.each((_i: number, el: unknown) => {
      if (author) return;
      const text = $(el as Parameters<typeof $>[0]).text().trim();
      const match = text.match(/作\s*者[：:]\s*(.+)/);
      if (match) {
        author = match[1].trim();
      }
    });
    // Fallback: if no "作者：" pattern found, use first matched element's text directly
    if (!author && authorEls.length > 0) {
      author = authorEls.first().text().trim();
    }
  }

  // Latest chapter
  let latestChapter = '';
  if (s.searchResultLatest) {
    const latestEls = $row.find(s.searchResultLatest);
    latestEls.each((_i: number, el: unknown) => {
      if (latestChapter) return;
      const text = $(el as Parameters<typeof $>[0]).text().trim();
      if (/最新章节[：:]/.test(text)) {
        const linkText = $(el as Parameters<typeof $>[0]).find('a').text().trim();
        latestChapter = linkText || text.replace(/.*最新章节[：:]\s*/, '').trim();
      }
    });
  }

  // Cover image from search results
  const cover = extractCoverFromRow($row, source) || deriveCoverUrl(url, source);

  return {
    id: encodeBase64Url(url),
    title,
    author,
    cover,
    latestChapter,
    url,
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q')?.trim();
  const sourceId = searchParams.get('source')?.trim();

  if (!q) {
    return NextResponse.json(
      { error: '请输入搜索关键词' },
      { status: 400 }
    );
  }

  let source = getSource(sourceId || undefined);
  if (!source) {
    const configParam = searchParams.get('sourceConfig');
    if (configParam) {
      try {
        const custom = JSON.parse(configParam) as SourceConfig;
        registerCustomSource(custom);
        source = getSource(sourceId || undefined);
      } catch {
        // ignore invalid config
      }
    }
  }
  if (!source) {
    return NextResponse.json(
      { error: '未知的书源' },
      { status: 400 }
    );
  }

  const SEARCH_BASE = source.base + source.searchPath;
  const searchKeyName = source.searchKeyName || 'searchkey';
  const page = parseInt(searchParams.get('page') || '1', 10);

  try {
    let searchUrl = `${SEARCH_BASE}?${searchKeyName}=${encodeURIComponent(q)}`;
    // Append page parameter if supported by the source
    if (page > 1) {
      const pageParam = source.searchPageKeyName || 'page';
      searchUrl += `&${pageParam}=${page}`;
    }
    console.log('[search] fetching:', searchUrl);
    const html = await fetchHtml(searchUrl);
    const $ = loadCheerio(html);

    const results: SearchResult[] = [];
    const seen = new Set<string>();

    $(source.selectors.searchResultRow).each((_, row) => {
      const result = extractSearchResult($, $(row), source);
      if (!result) return;
      if (seen.has(result.url)) return;
      seen.add(result.url);
      results.push(result);
    });

    // Heuristic: if we got a full page of results, assume there are more pages.
    // Most sources show 10-20 results per page.
    const hasMore = results.length >= 8;

    return NextResponse.json({
      query: q,
      count: results.length,
      results,
      hasMore,
    });
  } catch (err: unknown) {
    console.error('[API /search]', err);
    return NextResponse.json(
      { error: '获取来源失败，请重试或更换节点' },
      { status: 502 }
    );
  }
}
