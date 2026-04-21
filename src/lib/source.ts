// 数据源配置 — 可扩展多个镜像站，按顺序 fallback
export const SOURCES = [
  {
    name: 'xbiquge',
    base: 'https://www.xbiquge.la',
    domainAliases: ['www.xbiqugu.la', 'xbiqugu.la'],
    searchPath: '/modules/article/waps.php',
    // 各页面对应的选择器配置，不同站点结构不同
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

export const DEFAULT_SOURCE = SOURCES[0];

// 从环境变量读取自定义源（高级用户可自行部署反向代理）
export function getSource() {
  const envBase = process.env.NOVEL_SOURCE_BASE;
  if (envBase) {
    return { ...DEFAULT_SOURCE, base: envBase };
  }
  return DEFAULT_SOURCE;
}
