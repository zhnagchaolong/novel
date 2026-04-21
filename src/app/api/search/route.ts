import { NextRequest, NextResponse } from 'next/server';
import { fetchHtml, loadCheerio } from '@/lib/fetcher';
import { encodeBase64Url } from '@/lib/codec';
import type { SearchResult } from '@/types';

export { type SearchResult };

const SEARCH_BASE = 'https://www.xbiquge.la/modules/article/waps.php';

function normalizeUrl(url: string): string {
  return url
    .replace(/^http:\/\/www\.xbiqugu\.la/, 'https://www.xbiquge.la')
    .replace(/^http:\/\/www\.xbiquge\.la/, 'https://www.xbiquge.la');
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q')?.trim();

  if (!q) {
    return NextResponse.json(
      { error: '请输入搜索关键词' },
      { status: 400 }
    );
  }

  try {
    const searchUrl = `${SEARCH_BASE}?searchkey=${encodeURIComponent(q)}`;
    const html = await fetchHtml(searchUrl);
    const $ = loadCheerio(html);

    const results: SearchResult[] = [];
    const seen = new Set<string>();

    $('table.grid tr').slice(1).each((_, row) => {
      const tds = $(row).find('td');
      if (tds.length < 3) return;

      const titleLink = tds.eq(0).find('a');
      const title = titleLink.text().trim();
      const url = normalizeUrl(titleLink.attr('href') || '');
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
        latestChapter,
        url,
      });
    });

    return NextResponse.json({
      query: q,
      count: results.length,
      results,
    });
  } catch (err:unknown) {
    console.error('[API /search]', err);
    return NextResponse.json(
      {
        error: '获取来源失败，请重试或更换节点',
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 502 }
    );
  }
}
