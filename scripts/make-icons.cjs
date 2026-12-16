// Renders the app icon SVG to PNGs with Playwright Chromium (only needed to regenerate icons).
// NODE_PATH=$(npm root -g) node scripts/make-icons.cjs
const { chromium } = require('playwright');
const { mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#5b6f5a"/>
  <g transform="translate(${pad} ${pad}) scale(${(512 - 2 * pad) / 512})">
    <rect x="206" y="78" width="100" height="44" rx="10" fill="#e9e4d8"/>
    <rect x="226" y="120" width="60" height="44" fill="#d9d2c2"/>
    <rect x="136" y="160" width="240" height="274" rx="46" fill="#f6f4ef"/>
    <rect x="176" y="236" width="160" height="128" rx="18" fill="none" stroke="#5b6f5a" stroke-width="10" opacity=".55"/>
    <circle cx="256" cy="300" r="22" fill="#5b6f5a" opacity=".65"/>
  </g>
</svg>`;
const out = path.join(__dirname, '../public/icons');
mkdirSync(out, { recursive: true });
(async () => {
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const [name, size, pad] of [['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['icon-maskable-512.png', 512, 70], ['apple-touch-icon.png', 180, 10]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${svg(pad).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  writeFileSync(path.join(out, name), await page.screenshot({ type: 'png' }));
}
await browser.close();
console.log('icons written');
})();
