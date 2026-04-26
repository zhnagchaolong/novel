export interface SourceConfig {
  id: string;
  name: string;
  base: string;
  domainAliases: string[];
  searchPath: string;
  searchKeyName?: string;
  searchMethod?: 'get' | 'post';
  selectors: {
    searchResultRow: string;
    bookTitle: string;
    bookAuthor: string;
    bookIntro: string;
    bookCover: string;
    chapterList: string;
    chapterFallbacks: string[];
    chapterContent: string;
    chapterNav: string;
  };
}

export const BUILTIN_SOURCES: SourceConfig[] = [
  {
    id: 'xbiqugu',
    name: '新笔趣阁',
    base: 'http://www.xbiqugu.la',
    domainAliases: ['www.xbiqugu.la', 'xbiqugu.la'],
    searchPath: '/modules/article/waps.php',
    selectors: {
      searchResultRow: 'table.grid tr',
      bookTitle: '#info h1',
      bookAuthor: '#info p',
      bookIntro: '#intro',
      bookCover: '#fmimg img',
      chapterList: '#list dd a',
      chapterFallbacks: ['#catalog a', '.catalog li a', '#mlist a', '.chapter-item a', 'dl dd a', '#list a'],
      chapterContent: '#content',
      chapterNav: '.bottem1 a, .bottem a, #footlink a, .link a',
    },
  },
];

const sourceMap = new Map<string, SourceConfig>();
for (const s of BUILTIN_SOURCES) {
  sourceMap.set(s.id, s);
}

export function getSource(id?: string): SourceConfig | null {
  if (!id) {
    const envBase = process.env.NOVEL_SOURCE_BASE;
    if (envBase) {
      return { ...BUILTIN_SOURCES[0], base: envBase };
    }
    return BUILTIN_SOURCES[0];
  }
  return sourceMap.get(id) ?? null;
}

export function registerCustomSource(source: SourceConfig): void {
  sourceMap.set(source.id, source);
}

export function unregisterCustomSource(id: string): void {
  const builtin = BUILTIN_SOURCES.find((s) => s.id === id);
  if (!builtin) {
    sourceMap.delete(id);
  }
}

export function getAllSources(): SourceConfig[] {
  return Array.from(sourceMap.values());
}

export function isValidSourceUrl(url: string, source: SourceConfig): boolean {
  try {
    const urlObj = new URL(url);
    const host = urlObj.hostname.toLowerCase();
    const baseHost = new URL(source.base).hostname.toLowerCase();
    if (host === baseHost) return true;
    if (source.domainAliases?.some((alias) => {
      const a = alias.toLowerCase();
      return host === a || host.endsWith(`.${a}`);
    })) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
