import * as cheerio from 'cheerio';

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
];

function getRandomUA() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

export class FetcherError extends Error {
  constructor(
    message: string,
    public status?: number,
    public url?: string
  ) {
    super(message);
    this.name = 'FetcherError';
  }
}

// In-flight request deduplication: same URL shares one Promise
const inFlight = new Map<string, Promise<string>>();

export async function fetchHtml(url: string, options?: { timeout?: number }): Promise<string> {
  const existing = inFlight.get(url);
  if (existing) return existing;

  const promise = doFetchHtml(url, options).finally(() => {
    inFlight.delete(url);
  });
  inFlight.set(url, promise);
  return promise;
}

async function doFetchHtml(url: string, options?: { timeout?: number }): Promise<string> {
  const controller = new AbortController();
  const timeoutMs = options?.timeout ?? 15000;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': getRandomUA(),
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        Connection: 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new FetcherError(
        `请求失败: HTTP ${res.status}`,
        res.status,
        url
      );
    }

    const html = await res.text();
    if (!html || html.length < 100) {
      throw new FetcherError('返回内容为空或过小', res.status, url);
    }

    return html;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (err: any) {
    if (err.name === 'AbortError') {
      throw new FetcherError('请求超时，请重试', undefined, url);
    }
    if (err instanceof FetcherError) throw err;
    throw new FetcherError(
      err.message || '网络请求异常，请检查链接或更换节点',
      undefined,
      url
    );
  } finally {
    clearTimeout(timeout);
  }
}

export function loadCheerio(html: string) {
  return cheerio.load(html);
}

export function sanitizeText(text: string): string {
  return text
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/（本章完）/g, '')
    .replace(/www\..*?\.com/gi, '')
    .replace(/笔趣阁/g, '')
    .replace(/请记住本书首发域名.*?。/g, '')
    .trim();
}

export function sanitizeParagraphs(paragraphs: string[]): string[] {
  return paragraphs
    .map((p) => sanitizeText(p))
    .filter((p) => p.length > 0 && !/^\s*第[一二三四五六七八九十百千零\d]+章/.test(p));
}
