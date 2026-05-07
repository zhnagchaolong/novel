import { NextRequest, NextResponse } from 'next/server';
import { fetchHtml, loadCheerio } from '@/lib/fetcher';
import { encodeBase64Url } from '@/lib/codec';
import { getSource, registerCustomSource, isValidSourceUrl } from '@/lib/source';
import type { SourceConfig } from '@/lib/source';
import type { BookData, ChapterItem } from '@/types';

export { type BookData, type ChapterItem };

const MAX_LIST_PAGES = 20;
const LIST_PAGE_BATCH = 5;

function toAbsoluteUrl(href: string, base: string): string {
  if (href.startsWith('http')) return href;
  return new URL(href, base).href;
}

function cleanIntro(text: string, cleaners: SourceConfig['introCleaners']): string {
  let cleaned = text;
  if (cleaners) {
    for (const c of cleaners) {
      const regex = new RegExp(c.pattern, c.flags || '');
      cleaned = cleaned.replace(regex, c.replacement || '');
    }
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

function extractChaptersFromHtml(
  html: string,
  source: SourceConfig,
  bookUrl: string,
  seen: Set<string>
): ChapterItem[] {
  const $ = loadCheerio(html);
  const chapters: ChapterItem[] = [];

  const extract = (selector: string) => {
    $(selector).each((_, el) => {
      const $a = $(el);
      const chapterTitle = $a.text().trim();
      const href = $a.attr('href') || '';

      if (!chapterTitle || href === 'javascript:;' || href === '#' || href === '') return;
      // Skip items inside excluded ancestors (e.g. xbiquge puts section headers in <dt>)
      const skipAncestor = source.selectors.chapterListSkip;
      if (skipAncestor && $a.closest(skipAncestor).length > 0) return;

      const chapterUrl = toAbsoluteUrl(href, bookUrl);
      if (seen.has(chapterUrl)) return;
      seen.add(chapterUrl);

      chapters.push({
        id: encodeBase64Url(chapterUrl),
        title: chapterTitle,
        url: chapterUrl,
      });
    });
  };

  extract(source.selectors.chapterList);
  for (const fallback of source.selectors.chapterFallbacks) {
    if (chapters.length >= 5) break;
    extract(fallback);
  }

  return chapters;
}

async function fetchPaginatedChapterList(
  source: SourceConfig,
  bookUrl: string,
  seen: Set<string>,
  firstHtml?: string
): Promise<ChapterItem[]> {
  const allChapters: ChapterItem[] = [];

  // Page 1: reuse already-fetched HTML if provided, otherwise fetch fresh
  const html = firstHtml || await fetchHtml(bookUrl);
  const firstPageChapters = extractChaptersFromHtml(html, source, bookUrl, seen);
  allChapters.push(...firstPageChapters);

  const pageSelector = source.selectors.chapterListPages;
  if (!pageSelector) {
    return allChapters;
  }

  // Parse pagination links from page 1
  const $first = loadCheerio(html);
  const pageLinks: { page: number; url: string }[] = [];
  $first(pageSelector).each((_, el) => {
    const href = $first(el).attr('href') || '';
    const text = $first(el).text().trim();
    // Extract page number from URL like /cid/bid/index_2.html or text like "2"
    const pageMatch = href.match(/index_(\d+)\.html/);
    const pageNum = pageMatch ? parseInt(pageMatch[1], 10) : parseInt(text, 10);
    if (!isNaN(pageNum) && pageNum > 1) {
      pageLinks.push({ page: pageNum, url: toAbsoluteUrl(href, bookUrl) });
    }
  });

  if (pageLinks.length === 0) {
    return allChapters;
  }

  // Determine max page and build sequential URLs
  const maxPage = Math.min(Math.max(...pageLinks.map((p) => p.page)), MAX_LIST_PAGES);
  const sampleUrl = pageLinks[0].url;
  // Derive URL template from sample, e.g. https://www.ciluke.com/84/84604/index_2.html
  const urlTemplate = sampleUrl.replace(/index_\d+\.html$/, 'index_{page}.html');

  // Fetch remaining pages in parallel batches to reduce total latency
  for (let page = 2; page <= maxPage; page += LIST_PAGE_BATCH) {
    const batchUrls: string[] = [];
    for (let i = 0; i < LIST_PAGE_BATCH && page + i <= maxPage; i++) {
      batchUrls.push(urlTemplate.replace('{page}', String(page + i)));
    }

    const htmls = await Promise.all(
      batchUrls.map(async (pageUrl) => {
        try {
          return await fetchHtml(pageUrl);
        } catch {
          return null;
        }
      })
    );

    for (const pageHtml of htmls) {
      if (!pageHtml) continue;
      const pageChapters = extractChaptersFromHtml(pageHtml, source, bookUrl, seen);
      allChapters.push(...pageChapters);
    }
  }

  return allChapters;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url')?.trim();
  const sourceId = searchParams.get('source')?.trim();

  if (!url) {
    return NextResponse.json(
      { error: '请提供小说链接' },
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

  if (!isValidSourceUrl(url, source)) {
    return NextResponse.json(
      { error: '无效的请求地址' },
      { status: 400 }
    );
  }

  try {
    const html = await fetchHtml(url);
    const $ = loadCheerio(html);

    const title = $(source.selectors.bookTitle).text().trim();
    if (!title) {
      return NextResponse.json(
        { error: '未找到书籍信息，请检查链接是否正确' },
        { status: 404 }
      );
    }

    // Extract author
    let author = '';
    $(source.selectors.bookAuthor).each((_, el) => {
      if (author) return;
      const text = $(el).text().trim();
      if (source.authorRegex) {
        const match = text.match(new RegExp(source.authorRegex));
        if (match) {
          author = match[1].trim();
        }
      } else {
        author = text;
      }
    });

    const intro = cleanIntro($(source.selectors.bookIntro).text(), source.introCleaners);

    let cover = $(source.selectors.bookCover).attr('src') || '';
    if (cover) {
      if (!cover.startsWith('http')) {
        cover = new URL(cover, url).href;
      }
      cover = cover.replace(/^http:/, 'https:');
      if (source.domainAliases) {
        for (const alias of source.domainAliases) {
          cover = cover.replace(new RegExp(`https://(www\\.)?${alias.replace(/\./g, '\\.')}`, 'g'), source.base);
        }
      }
    }

    const seen = new Set<string>();
    const chapters = await fetchPaginatedChapterList(source, url, seen, html);

    return NextResponse.json({
      bookData: {
        title,
        author,
        cover,
        intro,
        url,
      },
      chapters,
    });
  } catch (err: unknown) {
    console.error('[API /book]', err);
    return NextResponse.json(
      { error: '获取来源失败，请重试或更换节点' },
      { status: 502 }
    );
  }
}
