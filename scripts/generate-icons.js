const sharp = require('sharp');

const svg192 = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192">
  <rect width="192" height="192" rx="24" fill="#6366F1"/>
  <text x="96" y="132" font-size="100" text-anchor="middle" fill="white" font-family="serif">书</text>
</svg>`;

const svg512 = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="64" fill="#6366F1"/>
  <text x="256" y="360" font-size="280" text-anchor="middle" fill="white" font-family="serif">书</text>
</svg>`;

async function generate() {
  await sharp(Buffer.from(svg192))
    .png()
    .toFile('public/icon-192x192.png');
  console.log('Generated public/icon-192x192.png');

  await sharp(Buffer.from(svg512))
    .png()
    .toFile('public/icon-512x512.png');
  console.log('Generated public/icon-512x512.png');
}

generate().catch(console.error);
