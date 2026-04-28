import type { SourceConfig } from './source';

/**
 * Derive cover image URL from book page URL.
 * Uses source.coverTemplate if available, otherwise falls back to xbiquge pattern.
 *
 * Template placeholders:
 *   {catId}  - first numeric path segment
 *   {bookId} - second numeric path segment
 */
export function deriveCoverUrl(bookUrl: string, source?: SourceConfig | null): string | undefined {
  try {
    const urlObj = new URL(bookUrl);
    const path = urlObj.pathname;
    const match = path.match(/^\/(\d+)\/(\d+)\/?\s*$/);
    if (!match) return undefined;
    const [, catId, bookId] = match;

    const template = source?.coverTemplate;
    if (template) {
      return `${urlObj.origin}${template.replace(/{catId}/g, catId).replace(/{bookId}/g, bookId)}`;
    }

    return `${urlObj.origin}/files/article/image/${catId}/${bookId}/${bookId}s.jpg`;
  } catch {
    return undefined;
  }
}
