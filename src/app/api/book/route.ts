import { NextRequest, NextResponse } from 'next/server';
import { fetchHtml, loadCheerio } from '@/lib/fetcher';
import { encodeBase64Url } from '@/lib/codec';
import type { BookData, ChapterItem } from '@/types';

export { type BookData, type ChapterItem };

function toAbsoluteUrl(href: string, base: string): string {
  if (href.startsWith('http')) return href;
  const baseUrl = new URL(base);
  if (href.startsWith('/')) {
    return `${baseUrl.origin}${href}`;
  }
  const path = baseUrl.pathname.replace(/\/+$/, '');
  return `${baseUrl.origin}${path}/${href}`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url')?.trim();

  if (!url) {
    return NextResponse.json(
      { error: '请提供小说链接' },
      { status: 400 }
    );
  }

  try {
    const html = await fetchHtml(url);
    const $ = loadCheerio(html);

    const title = $('#info h1').text().trim();
    if (!title) {
      return NextResponse.json(
        { error: '未找到书籍信息，请检查链接是否正确' },
        { status: 404 }
      );
    }

    // Extract author from "作者：xxx" text
    let author = '';
    $('#info p').each((_, el) => {
      const text = $(el).text().trim();
      const match = text.match(/作\s*者[：:]\s*(.+)/);
      if (match) {
        author = match[1].trim();
      }
    });

    const intro = $('#intro')
      .text()
      .replace(/手机阅读.*免费阅读/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    const chapters: ChapterItem[] = [];
    const seen = new Set<string>();

    // Robust chapter extraction with fallbacks for volume-based structures
    const extractChapters = (selector: string) => {
      $(selector).each((_, el) => {
        const $a = $(el);
        const chapterTitle = $a.text().trim();
        const href = $a.attr('href') || '';

        if (!chapterTitle || href === 'javascript:;' || href === '#' || href === '') return;
        // Skip volume titles inside <dt> when using broad selector
        if (selector === '#list a' && $a.closest('dt').length > 0) return;

        const chapterUrl = toAbsoluteUrl(href, url);
        if (seen.has(chapterUrl)) return;
        seen.add(chapterUrl);

        chapters.push({
          id: encodeBase64Url(chapterUrl),
          title: chapterTitle,
          url: chapterUrl,
        });
      });
    };

    // Strategy 1: Standard dd-based chapter list
    extractChapters('#list dd a');

    // Strategy 2: Fallback selectors for different DOM structures
    if (chapters.length < 5) {
      extractChapters('#catalog a');
    }
    if (chapters.length < 5) {
      extractChapters('.catalog li a');
    }
    if (chapters.length < 5) {
      extractChapters('#mlist a');
    }
    if (chapters.length < 5) {
      extractChapters('.chapter-item a');
    }

    // Strategy 3: For volume-based books where chapters are <a> directly under <dl>
    // but not wrapped in <dd>, e.g. <dl><dt>Vol1</dt><a>Ch1</a><a>Ch2</a>...</dl>
    if (chapters.length < 5) {
      extractChapters('#list a');
    }

    return NextResponse.json({
      bookData: {
        title,
        author,
        intro,
        url,
      },
      chapters,
    });
  } catch (err: unknown) {
    console.error('[API /book]', err);
    return NextResponse.json(
      {
        error: '获取来源失败，请重试或更换节点',
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 502 }
    );
  }
}
