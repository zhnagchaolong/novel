/**
 * 将外部图片 URL 转为本地代理 URL
 * 绕过浏览器的跨域/Referer/DNS 限制
 */
export function proxyImage(url: string): string {
  if (!url) return '';
  // 已经是本地代理的不再处理
  if (url.startsWith('/api/image')) return url;
  // 相对路径直接返回
  if (url.startsWith('/')) return url;
  return `/api/image?url=${encodeURIComponent(url)}`;
}
