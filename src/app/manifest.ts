import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '极简小说阅读器',
    short_name: '极简阅读',
    description: '一款用于深度静享极简阅读模式的离线阅读器',
    start_url: '/',
    display: 'standalone',
    background_color: '#F4F0EB',
    theme_color: '#F4F0EB',
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
