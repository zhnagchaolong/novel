import { NextRequest, NextResponse } from 'next/server';
import { fetchHtml, loadCheerio } from '@/lib/fetcher';
import { encodeBase64Url } from '@/lib/codec';
import { getSource, registerCustomSource, isValidSourceUrl } from '@/lib/source';
import type { SourceConfig } from '@/lib/source';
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

    // Extract author from "作者：xxx" text
    let author = '';
    $(source.selectors.bookAuthor).each((_, el) => {
      const text = $(el).text().trim();
      const match = text.match(/作\s*者[：:]\s*(.+)/);
      if (match) {
        author = match[1].trim();
      }
    });

    const intro = $(source.selectors.bookIntro)
      .text()
      .replace(/手机阅读.*免费阅读/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    let cover = $(source.selectors.bookCover).attr('src') || '';
    // Normalize cover URL: resolve relative paths, force https, unify domain aliases
    if (cover) {
      if (!cover.startsWith('http')) {
        cover = new URL(cover, url).href;
      }
      // Force https to avoid mixed-content in browser
      cover = cover.replace(/^http:/, 'https:');
      // Unify domain aliases (e.g. xbiqugu.la -> xbiquge.la)
      if (source.domainAliases) {
        for (const alias of source.domainAliases) {
          cover = cover.replace(new RegExp(`https://(www\\.)?${alias.replace(/\./g, '\\.')}`, 'g'), source.base);
        }
      }
    }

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

    // Strategy 1: Primary chapter selector
    extractChapters(source.selectors.chapterList);

    // Strategy 2: Fallback selectors for different DOM structures
    for (const fallback of source.selectors.chapterFallbacks) {
      if (chapters.length >= 5) break;
      extractChapters(fallback);
    }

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
