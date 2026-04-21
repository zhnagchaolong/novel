import { NextRequest, NextResponse } from 'next/server';
import { fetchHtml, loadCheerio, sanitizeParagraphs } from '@/lib/fetcher';
import type { ChapterData } from '@/types';

export { type ChapterData };

const AD_PATTERNS = [
  /最新网址：.*?\s*/gi,
  /请记住本书首发域名：.*?。/gi,
  /手机阅读.*?(?:免费阅读|无弹窗)/gi,
  /手机站全新改版升级地址：.*/gi,
  /点击进去.*?给个好评呗.*?。/gi,
  /分数越高更新越快.*?。/gi,
  /据说给.*?打满分的最后都找到了.*?。/gi,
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

function cleanAdText(text: string): string {
  let cleaned = text;
  for (const pattern of AD_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }
  return cleaned
    .replace(/[\t\r]+/g, '')
    .replace(/\n+/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractChapterTitle(pageTitle: string): { bookTitle: string; chapterTitle: string } {
  // Typical format: "圣墟 第二章 后文明时代_玄幻小说_香书小说"
  const parts = pageTitle.split(/[_\-|]/);
  const mainPart = parts[0]?.trim() || pageTitle;

  // Try to split by space: "BookName ChapterName"
  const spaceIdx = mainPart.indexOf(' ');
  if (spaceIdx > 0) {
    return {
      bookTitle: mainPart.slice(0, spaceIdx).trim(),
      chapterTitle: mainPart.slice(spaceIdx + 1).trim(),
    };
  }

  return { bookTitle: mainPart, chapterTitle: mainPart };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url')?.trim();

  if (!url) {
    return NextResponse.json(
      { error: '请提供章节链接' },
      { status: 400 }
    );
  }

  try {
    const html = await fetchHtml(url);
    const $ = loadCheerio(html);

    const pageTitle = $('title').text().trim();
    const { bookTitle, chapterTitle } = extractChapterTitle(pageTitle);

    const $content = $('#content');
    if (!$content.length) {
      return NextResponse.json(
        { error: '未找到章节正文，请检查链接或更换来源' },
        { status: 404 }
      );
    }

    // Remove script/style tags inside content
    $content.find('script, style, ins, iframe, div').remove();

    // Extract paragraphs: split by <br> tags or use <p> tags
    const rawHtml = $content.html() || '';
    const paragraphs: string[] = [];

    // Strategy 1: If there are <p> tags with substantial text, use them
    const $paragraphs = $content.find('p');
    if ($paragraphs.length > 3) {
      $paragraphs.each((_, el) => {
        const text = $(el).text().trim();
        if (text.length > 0) paragraphs.push(text);
      });
    } else {
      // Strategy 2: Split by <br> tags
      const parts = rawHtml
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .split(/<br\s*\/?>/i);

      for (const part of parts) {
        const text = loadCheerio(part).text().trim();
        if (text.length > 0) paragraphs.push(text);
      }
    }

    // Clean ads and filter empty lines
    const content = sanitizeParagraphs(
      paragraphs.map((p) => cleanAdText(p))
    );

    if (content.length === 0) {
      return NextResponse.json(
        { error: '章节内容为空，可能已被反爬拦截或链接失效' },
        { status: 404 }
      );
    }

    // Navigation links
    let prevUrl: string | null = null;
    let nextUrl: string | null = null;
    let tocUrl: string | null = null;

    const $nav = $('.bottem1 a, .bottem a, #footlink a, .link a');
    $nav.each((_, el) => {
      const $a = $(el);
      const text = $a.text().trim();
      const href = $a.attr('href') || '';

      if (href === 'javascript:;' || href === '#' || !href) return;

      const absUrl = href.startsWith('http')
        ? href
        : new URL(href, url).href;

      if (text.includes('上一章')) prevUrl = absUrl;
      else if (text.includes('下一章')) nextUrl = absUrl;
      else if (text.includes('目录') || text.includes('章节目录')) tocUrl = absUrl;
    });

    // Fallback: derive toc URL from chapter URL
    if (!tocUrl) {
      const urlObj = new URL(url);
      const pathParts = urlObj.pathname.split('/');
      pathParts.pop(); // remove chapter.html
      tocUrl = `${urlObj.origin}${pathParts.join('/')}/`;
    }

    return NextResponse.json({
      title: chapterTitle,
      bookTitle,
      content,
      prevUrl,
      nextUrl,
      tocUrl,
      url,
    });
  } catch (err: any) {
    console.error('[API /chapter]', err);
    return NextResponse.json(
      {
        error: '获取来源失败，请重试或更换节点',
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 502 }
    );
  }
}
