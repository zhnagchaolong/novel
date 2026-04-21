/**
 * Derive cover image URL from book page URL (xbiquge pattern)
 * e.g. https://www.xbiquge.la/119/119151/ -> https://www.xbiquge.la/files/article/image/119/119151/119151s.jpg
 */
export function deriveCoverUrl(bookUrl: string): string | undefined {
  try {
    const urlObj = new URL(bookUrl);
    const path = urlObj.pathname;
    const match = path.match(/^\/(\d+)\/(\d+)\/?\s*$/);
    if (!match) return undefined;
    const [, catId, bookId] = match;
    return `${urlObj.origin}/files/article/image/${catId}/${bookId}/${bookId}s.jpg`;
  } catch {
    return undefined;
  }
}
