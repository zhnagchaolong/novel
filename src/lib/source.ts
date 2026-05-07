export interface SourceConfig {
  id: string;
  name: string;
  base: string;
  domainAliases: string[];
  searchPath: string;
  searchKeyName?: string;
  searchPageKeyName?: string;
  searchMethod?: 'get' | 'post';
  /** Template for cover URL, e.g. '/images/{catId}/{bookId}/{bookId}s.jpg' */
  coverTemplate?: string;
  selectors: {
    searchResultRow: string;
    /** Relative selector inside resultRow for the title element. Defaults to first <a>. */
    searchResultTitle?: string;
    /** Relative selector inside resultRow for the URL element. Defaults to searchResultTitle or first <a>. */
    searchResultUrl?: string;
    /** Relative selector inside resultRow for the author element. */
    searchResultAuthor?: string;
    /** Relative selector inside resultRow for the latest-chapter element. */
    searchResultLatest?: string;
    /** Relative selector inside resultRow for the cover image. Defaults to first <img>. */
    searchResultCover?: string;
    bookTitle: string;
    bookAuthor: string;
    bookIntro: string;
    bookCover: string;
    chapterList: string;
    chapterFallbacks: string[];
    chapterContent: string;
    chapterNav: string;
    /** Selector for chapter-list pagination links (e.g. '.pages .pagination a') */
    chapterListPages?: string;
    /** Skip chapter links that are inside these ancestor elements (e.g. 'dt') */
    chapterListSkip?: string;
    /** Selector for chapter-content pagination links (e.g. '.pages .pagination a') */
    chapterContentPages?: string;
  };
  /**
   * Regex with one capture group to extract author name from bookAuthor selector text.
   * If omitted, the full text of the matched element is used as author.
   */
  authorRegex?: string;
  /** Ordered list of regex replacements to clean intro text. */
  introCleaners?: { pattern: string; flags?: string; replacement?: string }[];
  /** Additional ad patterns for this source (merged with global defaults). */
  adPatterns?: { pattern: string; flags?: string }[];
}

export const BUILTIN_SOURCES: SourceConfig[] = [
  {
    id: 'xbiqugu',
    name: '新笔趣阁',
    base: 'http://www.xbiqugu.la',
    domainAliases: ['www.xbiqugu.la', 'xbiqugu.la'],
    searchPath: '/modules/article/waps.php',
    coverTemplate: '/files/article/image/{catId}/{bookId}/{bookId}s.jpg',
    selectors: {
      searchResultRow: 'table.grid tr',
      searchResultTitle: 'td:first-child a',
      searchResultUrl: 'td:first-child a',
      searchResultAuthor: 'td:nth-child(3)',
      searchResultLatest: 'td:nth-child(2)',
      bookTitle: '#info h1',
      bookAuthor: '#info p',
      bookIntro: '#intro',
      bookCover: '#fmimg img',
      chapterList: '#list dd a',
      chapterFallbacks: ['#catalog a', '.catalog li a', '#mlist a', '.chapter-item a', 'dl dd a', '#list a'],
      chapterListSkip: 'dt',
      chapterContent: '#content',
      chapterNav: '.bottem1 a, .bottem a, #footlink a, .link a',
    },
    authorRegex: '作\\s*者[：:]\\s*(.+)',
    introCleaners: [
      { pattern: '手机阅读.*免费阅读', flags: 'gi', replacement: '' },
    ],
  },
  {
    id: 'ciluke',
    name: '思路客',
    base: 'https://www.ciluke.com',
    domainAliases: ['www.ciluke.com', 'ciluke.com'],
    searchPath: '/search.php',
    searchKeyName: 'q',
    coverTemplate: '/images/{catId}/{bookId}/{bookId}s.jpg',
    selectors: {
      searchResultRow: '.col-12.col-md-6 dl',
      searchResultTitle: 'h3 a',
      searchResultUrl: 'h3 a',
      searchResultAuthor: '.book_other',
      searchResultLatest: '.book_other',
      searchResultCover: 'dt a img',
      bookTitle: '.info h1',
      bookAuthor: '.options li:first-child a',
      bookIntro: '#intro_pc',
      bookCover: '.img-thumbnail',
      chapterList: '.book_list2 li a',
      chapterFallbacks: ['.book_list li a', '.book_info a', '#list a', '.catalog a', 'ul.row li a'],
      chapterContent: 'article',
      chapterNav: '.nav-bottom a',
      chapterListPages: '.pages .pagination a',
    },
    introCleaners: [
      { pattern: '简介[：:]\\s*', flags: '', replacement: '' },
      { pattern: '您要是觉得《.+》还不错的话.*推荐.*!', flags: '', replacement: '' },
      { pattern: '手机阅读.*免费阅读', flags: 'gi', replacement: '' },
    ],
    adPatterns: [
      { pattern: '第\\(\\d+/\\d+\\)页', flags: 'gi' },
    ],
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
