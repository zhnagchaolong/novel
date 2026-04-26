const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3D3229"/>
      <stop offset="100%" stop-color="#5C4D3D"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#000" flood-opacity="0.25"/>
    </filter>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <!-- Open book -->
  <path d="M148 188 Q256 148 364 188 L364 348 Q256 308 148 348 Z" fill="none" stroke="#F4F0EB" stroke-width="16" stroke-linejoin="round"/>
  <path d="M256 168 L256 328" stroke="#F4F0EB" stroke-width="12" stroke-linecap="round"/>
  <!-- Page lines left -->
  <line x1="180" y1="210" x2="240" y2="210" stroke="#F4F0EB" stroke-width="6" stroke-linecap="round" opacity="0.6"/>
  <line x1="180" y1="234" x2="240" y2="234" stroke="#F4F0EB" stroke-width="6" stroke-linecap="round" opacity="0.6"/>
  <line x1="180" y1="258" x2="220" y2="258" stroke="#F4F0EB" stroke-width="6" stroke-linecap="round" opacity="0.6"/>
  <!-- Page lines right -->
  <line x1="272" y1="210" x2="332" y2="210" stroke="#F4F0EB" stroke-width="6" stroke-linecap="round" opacity="0.6"/>
  <line x1="272" y1="234" x2="332" y2="234" stroke="#F4F0EB" stroke-width="6" stroke-linecap="round" opacity="0.6"/>
  <line x1="292" y1="258" x2="332" y2="258" stroke="#F4F0EB" stroke-width="6" stroke-linecap="round" opacity="0.6"/>
  <!-- Bookmark ribbon -->
  <path d="M328 188 L328 272 L344 256 L360 272 L360 188" fill="none" stroke="#D4A373" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>
</svg>`;

async function generate() {
  const publicDir = path.join(__dirname, '..', 'public');

  // 512x512
  await sharp(Buffer.from(svg))
    .resize(512, 512)
    .png()
    .toFile(path.join(publicDir, 'icon-512x512.png'));

  // 192x192
  await sharp(Buffer.from(svg))
    .resize(192, 192)
    .png()
    .toFile(path.join(publicDir, 'icon-192x192.png'));

  console.log('Icons generated successfully');
}

generate().catch(console.error);
