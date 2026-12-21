// Makes the site's icons in public/ from the kit's Icon file. Run: node build-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const root = new URL('../../../../', import.meta.url);
const icon = readFileSync(new URL('../Logo/Icon/Mashq Icon Light.svg', import.meta.url), 'latin1');
const [tile, tick] = [...icon.matchAll(/ d="([^"]+)"/g)].map(m => m[1].replace(/\s+/g, ''));
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 176 176">${body}</svg>`;

// Browser tab: follows the device's light or dark.
writeFileSync(
  new URL('public/favicon.svg', root),
  svg(`<style>.t{fill:#0f3d2f}.k{fill:#ffffff}@media(prefers-color-scheme:dark){.t{fill:#eaf4ef}.k{fill:#0c1612}}</style><path class="t" d="${tile}"/><path class="k" d="${tick}"/>`),
);

const rounded = svg(`<path fill="#0f3d2f" d="${tile}"/><path fill="#ffffff" d="${tick}"/>`);
// Phones cut their own shape, so these fill the square and keep the tick well inside it.
const square = scale => svg(`<path fill="#0f3d2f" d="M0 0h176v176H0z"/><path fill="#ffffff" transform="translate(88 88) scale(${scale}) translate(-88 -88)" d="${tick}"/>`);

const browser = await chromium.launch({ channel: 'msedge' });
for (const [file, size, art] of [
  ['icon-192.png', 192, rounded],
  ['icon-512.png', 512, rounded],
  ['icon-maskable-512.png', 512, square(0.88)],
  ['apple-touch-icon.png', 180, square(0.95)],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${art}`);
  await page.screenshot({ path: new URL('public/' + file, root).pathname.slice(1).replaceAll('%20', ' '), omitBackground: art === rounded });
  await page.close();
}
await browser.close();
