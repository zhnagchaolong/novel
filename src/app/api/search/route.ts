import { NextRequest, NextResponse } from 'next/server';
import { fetchHtml, loadCheerio } from '@/lib/fetcher';
import { encodeBase64Url } from '@/lib/codec';
import { getSource, registerCustomSource } from '@/lib/source';
import type { SourceConfig } from '@/lib/source';
import { deriveCoverUrl } from '@/lib/cover';
import type { SearchResult } from '@/types';

export { type SearchResult };

function normalizeUrl(url: string, base: string): string {
  const domain = base.replace(/^https?:\/\//, '');
  return url
    .replace(new RegExp(`^http://www\\.${domain.replace(/\./g, '\\.')}`), base)
    .replace(new RegExp(`^http://\\.${domain.replace(/\./g, '\\.')}`), base)
    .replace(new RegExp(`^https://www\\.${domain.replace(/\./g, '\\.')}`), base);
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

  try {
    const searchUrl = `${SEARCH_BASE}?searchkey=${encodeURIComponent(q)}`;
    console.log('[search] fetching:', searchUrl);
    const html = await fetchHtml(searchUrl);
    const $ = loadCheerio(html);

    const results: SearchResult[] = [];
    const seen = new Set<string>();

    $('table.grid tr').slice(1).each((_, row) => {
      const tds = $(row).find('td');
      if (tds.length < 3) return;

      const titleLink = tds.eq(0).find('a');
      const title = titleLink.text().trim();
      const url = normalizeUrl(titleLink.attr('href') || '', source.base);
      const latestChapter = tds.eq(1).text().trim();
      const author = tds.eq(2).text().trim();

      if (!title || !url) return;

      // Deduplicate by URL
      if (seen.has(url)) return;
      seen.add(url);

      results.push({
        id: encodeBase64Url(url),
        title,
        author,
        cover: deriveCoverUrl(url),
        latestChapter,
        url,
      });
    });

    return NextResponse.json({
      query: q,
      count: results.length,
      results,
    });
  } catch (err: unknown) {
    console.error('[API /search]', err);
    return NextResponse.json(
      { error: '获取来源失败，请重试或更换节点' },
      { status: 502 }
    );
  }
}
