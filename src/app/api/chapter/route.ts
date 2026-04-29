import { NextRequest, NextResponse } from 'next/server';
import { fetchHtml, loadCheerio, sanitizeParagraphs } from '@/lib/fetcher';
import { getSource, registerCustomSource, isValidSourceUrl } from '@/lib/source';
import type { SourceConfig } from '@/lib/source';
import type { ChapterData } from '@/types';

export { type ChapterData };

const GLOBAL_AD_PATTERNS = [
  /最新网址：.*?\s*/gi,
  /请记住本书首发域名：.*?。/gi,
  /手机阅读.*?(?:免费阅读|无弹窗)/gi,
  /手机站全新改版升级地址：.*/gi,
  /点击进去.*?给个好评呗.*?/gi,
  /分数越高更新越快.*?/gi,
  /据说给.*?打满分的最后都找到了.*?/gi,
  /笔趣阁/gi,
  /香书小说/gi,
  /www\.[a-z0-9-]+\.[a-z]{2,}/gi,
  /http:\/\/[^\s]+/gi,
  /（本章完）/gi,
  /天才一秒记住本站地址：.*?。/gi,
  /https:\/\/[^\s]+/gi,
  /『章节错误.*?』/gi,
  /『加入书签.*?』/gi,
  /【告知书友.*?】/gi,
];

function buildAdPatterns(source?: SourceConfig): RegExp[] {
  const patterns = [...GLOBAL_AD_PATTERNS];
  if (source?.adPatterns) {
    for (const p of source.adPatterns) {
      patterns.push(new RegExp(p.pattern, p.flags || ''));
    }
  }
  return patterns;
}

function cleanAdText(text: string, source?: SourceConfig): string {
  const patterns = buildAdPatterns(source);
  let cleaned = text;
  for (const pattern of patterns) {
    cleaned = cleaned.replace(pattern, '');
  }
  return cleaned
    .replace(/[\t\r]+/g, '')
    .replace(/\n+/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractParagraphs(html: string, contentSelector: string): string[] {
  const $ = loadCheerio(html);
  const $content = $(contentSelector);
  if (!$content.length) return [];

  // Only remove known ad/malicious tags. Do NOT remove <div> because some
  // sources (e.g. ciluke with Bootstrap grid) wrap chapter content in divs.
  $content.find('script, style, ins, iframe').remove();

  const paragraphs: string[] = [];
  const $paragraphs = $content.find('p');
  if ($paragraphs.length > 3) {
    $paragraphs.each((_, el) => {
      const text = $(el).text().trim();
      if (text.length > 0) paragraphs.push(text);
    });
  } else {
    const parts = ($content.html() || '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .split(/<br\s*\/?>/i);
    for (const part of parts) {
      const text = loadCheerio(part).text().trim();
      if (text.length > 0) paragraphs.push(text);
    }
  }
  return paragraphs;
}

/**
 * Detect content pagination marker in paragraphs.
 * Supports multiple formats: 第(1/3)页, 第1/3页, (1/3), 1/3, 第1页/共3页
 */
function detectContentPagination(paragraphs: string[]): { current: number; total: number } | null {
  const patterns = [
    /第[\s]*[（(](\d+)[/／](\d+)[)）][\s]*[页]?/,
    /第[\s]*(\d+)[/／](\d+)[\s]*[页]?/,
    /[（(](\d+)[/／](\d+)[)）]/,
    /(\d+)[/／](\d+)[\s]*[页]/,
    /第(\d+)页\s*\/\s*共(\d+)页/,
    /第(\d+)页\/共(\d+)页/,
  ];
  for (const p of paragraphs) {
    for (const regex of patterns) {
      const match = p.match(regex);
      if (match) {
        const current = parseInt(match[1], 10);
        const total = parseInt(match[2], 10);
        if (total > 1 && current >= 1 && current <= total) {
          return { current, total };
        }
      }
    }
  }
  return null;
}

/**
 * Fallback: scan raw HTML for pagination markers.
 * This catches markers that might have been stripped during paragraph extraction.
 */
function detectContentPaginationInHtml(html: string): { current: number; total: number } | null {
  const patterns = [
    /第[\s]*[（(](\d+)[/／](\d+)[)）][\s]*[页]?/,
    /第[\s]*(\d+)[/／](\d+)[\s]*[页]?/,
    /第(\d+)页\s*\/\s*共(\d+)页/,
    /第(\d+)页\/共(\d+)页/,
  ];
  for (const regex of patterns) {
    const match = html.match(regex);
    if (match) {
      const current = parseInt(match[1], 10);
      const total = parseInt(match[2], 10);
      if (total > 1 && current >= 1 && current <= total) {
        return { current, total };
      }
    }
  }
  return null;
}

/**
 * Detect content pagination by looking at page links in the DOM.
 * Returns the highest page number found.
 */
const MAX_CONTENT_PAGES = 10;
const CONTENT_PAGE_BATCH = 3;

function detectPaginationFromLinks(html: string, pageSelector: string, chapterUrl: string): number {
  const $ = loadCheerio(html);
  let maxPage = 1;
  $(pageSelector).each((_, el) => {
    const href = $(el).attr('href') || '';
    const text = $(el).text().trim();
    // Match _N.html or index_N.html in href
    const pageMatch = href.match(/[_-](\d+)\.html/);
    const pageNum = pageMatch ? parseInt(pageMatch[1], 10) : parseInt(text, 10);
    if (!isNaN(pageNum) && pageNum > maxPage) {
      maxPage = pageNum;
    }
  });
  return maxPage;
}

function getNextContentPageUrl(currentUrl: string, nextPage: number): string | null {
  if (!currentUrl.endsWith('.html')) return null;
  const base = currentUrl.replace(/\.html$/, '');
  // Strip any existing _N suffix before appending the new page number
  return base.replace(/_\d+$/, '') + `_${nextPage}.html`;
}

function extractChapterTitle(pageTitle: string): { bookTitle: string; chapterTitle: string } {
  const parts = pageTitle.split(/[_\-|]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) {
    return { bookTitle: pageTitle, chapterTitle: pageTitle };
  }

  const chapterPattern = /第[一二三四五六七八九十百千零\d\s]+章|第[一二三四五六七八九十百千零\d\s]+节|第[一二三四五六七八九十百千零\d\s]+回/;

  let chapterIdx = -1;
  for (let i = 0; i < parts.length; i++) {
    if (chapterPattern.test(parts[i])) {
      chapterIdx = i;
      break;
    }
  }

  if (chapterIdx === 0) {
    const first = parts[0];
    const spaceIdx = first.indexOf(' ');
    if (spaceIdx > 0) {
      return {
        bookTitle: first.slice(0, spaceIdx).trim(),
        chapterTitle: first.slice(spaceIdx + 1).trim(),
      };
    }
    return { bookTitle: first, chapterTitle: first };
  }

  if (chapterIdx > 0) {
    return {
      bookTitle: parts[0],
      chapterTitle: parts[chapterIdx],
    };
  }

  if (parts.length >= 2) {
    return { bookTitle: parts[0], chapterTitle: parts[1] };
  }
  return { bookTitle: parts[0], chapterTitle: parts[0] };
}

function extractNavLinks(html: string, navSelector: string, chapterUrl: string) {
  const $ = loadCheerio(html);
  let prevUrl: string | null = null;
  let nextUrl: string | null = null;
  let tocUrl: string | null = null;

  $(navSelector).each((_, el) => {
    const $a = $(el);
    const text = $a.text().trim();
    const href = $a.attr('href') || '';

    if (href === 'javascript:;' || href === '#' || !href) return;

    const absUrl = href.startsWith('http') ? href : new URL(href, chapterUrl).href;

    if (text.includes('上一章')) prevUrl = absUrl;
    else if (text.includes('下一章')) nextUrl = absUrl;
    else if (text.includes('目录') || text.includes('章节目录')) tocUrl = absUrl;
  });

  if (!tocUrl) {
    const urlObj = new URL(chapterUrl);
    const pathParts = urlObj.pathname.split('/');
    pathParts.pop();
    tocUrl = `${urlObj.origin}${pathParts.join('/')}/`;
  }

  return { prevUrl, nextUrl, tocUrl };
}

async function fetchPaginatedChapterContent(
  url: string,
  source: SourceConfig,
  firstHtml?: string
): Promise<{ paragraphs: string[]; nav: { prevUrl: string | null; nextUrl: string | null; tocUrl: string | null } }> {
  const allParagraphs: string[] = [];

  // Fetch first page (reuse provided HTML if available)
  const html = firstHtml || await fetchHtml(url);
  const firstParas = extractParagraphs(html, source.selectors.chapterContent);
  allParagraphs.push(...firstParas);

  const nav = extractNavLinks(html, source.selectors.chapterNav, url);

  // Strategy 1: detect pagination from "第(X/Y)页" marker in extracted text
  const markerPagination = detectContentPagination(firstParas);
  // Strategy 1b: fallback to raw HTML scan (paragraph extraction may strip divs/br)
  const htmlPagination = detectContentPaginationInHtml(html);
  let maxPage = markerPagination?.total ?? htmlPagination?.total ?? 1;

  // Strategy 2: detect pagination from page links in DOM (confirmation)
  if (source.selectors.chapterContentPages) {
    const linkMaxPage = detectPaginationFromLinks(html, source.selectors.chapterContentPages, url);
    if (linkMaxPage > maxPage) {
      maxPage = linkMaxPage;
    }
  }

  if (maxPage <= 1) {
    return { paragraphs: allParagraphs, nav };
  }

  // Cap total pages to avoid unbounded requests
  maxPage = Math.min(maxPage, MAX_CONTENT_PAGES);

  // Fetch remaining content pages in parallel batches to reduce latency
  const startPage = markerPagination ? markerPagination.current + 1 : 2;
  for (let page = startPage; page <= maxPage; page += CONTENT_PAGE_BATCH) {
    const batchEnd = Math.min(page + CONTENT_PAGE_BATCH - 1, maxPage);
    const batchPromises: Promise<string[] | null>[] = [];
    for (let p = page; p <= batchEnd; p++) {
      const pageUrl = getNextContentPageUrl(url, p);
      if (!pageUrl) break;
      batchPromises.push(
        fetchHtml(pageUrl, { timeout: 8000 })
          .then((pageHtml) => extractParagraphs(pageHtml, source.selectors.chapterContent))
          .catch((err) => {
            console.error('[chapter] sub-page failed:', pageUrl, err);
            return null;
          })
      );
    }
    const results = await Promise.all(batchPromises);
    for (const paras of results) {
      if (paras) allParagraphs.push(...paras);
    }
  }

  return { paragraphs: allParagraphs, nav };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url')?.trim();
  const sourceId = searchParams.get('source')?.trim();

  if (!url) {
    return NextResponse.json(
      { error: '请提供章节链接' },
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
    const pageTitle = html.match(/<title>(.*?)<\/title>/i)?.[1] || '';
    const { bookTitle, chapterTitle } = extractChapterTitle(pageTitle.trim());

    const { paragraphs, nav } = await fetchPaginatedChapterContent(url, source, html);

    const content = sanitizeParagraphs(
      paragraphs.map((p) => cleanAdText(p, source))
    );

    if (content.length === 0) {
      return NextResponse.json(
        { error: '章节内容为空，可能已被反爬拦截或链接失效' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      title: chapterTitle,
      bookTitle,
      content,
      prevUrl: nav.prevUrl,
      nextUrl: nav.nextUrl,
      tocUrl: nav.tocUrl,
      url,
    });
  } catch (err: unknown) {
    console.error('[API /chapter]', err);
    return NextResponse.json(
      { error: '获取来源失败，请重试或更换节点' },
      { status: 502 }
    );
  }
}
