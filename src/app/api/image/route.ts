import { NextRequest, NextResponse } from 'next/server';
import { getAllSources } from '@/lib/source';

function getAllowedImageDomains(): string[] {
  return getAllSources().flatMap((s) => [
    new URL(s.base).hostname,
    ...s.domainAliases,
  ]);
}

function isAllowedImageUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    const protocol = urlObj.protocol.toLowerCase();
    if (protocol !== 'http:' && protocol !== 'https:') return false;

    const port = urlObj.port;
    if (port && port !== '80' && port !== '443') return false;

    const host = urlObj.hostname.toLowerCase();
    const allowedDomains = getAllowedImageDomains();
    return allowedDomains.some(
      (domain) => host === domain.toLowerCase() || host.endsWith(`.${domain.toLowerCase()}`)
    );
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url')?.trim();

  if (!url) {
    return NextResponse.json({ error: '缺少图片地址' }, { status: 400 });
  }

  if (!isAllowedImageUrl(url)) {
    return NextResponse.json({ error: '不允许的图片域名' }, { status: 403 });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Referer: '',
      },
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(
        { error: '获取图片失败' },
        { status: res.status }
      );
    }

    const contentLength = res.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: '图片过大' },
        { status: 413 }
      );
    }

    const contentType = res.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return NextResponse.json(
        { error: '非图片类型' },
        { status: 400 }
      );
    }

    const buffer = await res.arrayBuffer();
    if (buffer.byteLength > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: '图片过大' },
        { status: 413 }
      );
    }

    return new Response(buffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch {
    return NextResponse.json(
      { error: '获取图片失败，请检查网络' },
      { status: 502 }
    );
  }
}
