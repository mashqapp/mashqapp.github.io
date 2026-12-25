// Turns pages.ts into HTML at build time. Runs in Node only (vite.config.ts).
import { existsSync, readFileSync } from 'node:fs';
import { calculatorLinks, type Page, PAGES } from './pages.ts';

export const SITE = 'https://mashqapp.github.io';
export const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const inline = (s: string) =>
  escape(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\[(.+?)\]\((.+?)\)/g, (_, words: string, href: string) => `<a href="${href}"${href.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''}>${words}</a>`);

const block = (b: string | string[]) => (typeof b === 'string' ? `<p>${inline(b)}</p>` : `<ul>${b.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`);

const page = (id: string): Page => {
  const p = PAGES.find(x => x.id === id);
  if (!p) throw new Error(`src/site/pages.ts has no page called ${id}`);
  return p;
};

export function pageHead(id: string) {
  const p = page(id);
  const url = `${SITE}/${p.id}/`;
  return `<title>${escape(p.title)}</title>
    <meta name="description" content="${escape(p.description)}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${escape(p.title)}" />
    <meta property="og:description" content="${escape(p.description)}" />`;
}

export function footer() {
  const links = (list: { href: string; name: string }[]) => list.map(l => `<li><a href="${l.href}">${escape(l.name)}</a></li>`).join('');
  return `<footer class="foot">
      <nav aria-label="Aggregate calculators"><b>Aggregate calculators</b><ul>${links(calculatorLinks)}</ul></nav>
      <nav aria-label="About Mashq"><b>Mashq</b><ul>${links([
        { href: '/help/', name: 'Help' },
        { href: '/about/', name: 'About' },
        { href: '/privacy/', name: 'Privacy' },
        { href: '/terms/', name: 'Terms' },
        { href: '/licences/', name: 'Licences' },
      ])}</ul></nav>
      <p class="muted small">Mashq has no link with any university, board or testing body. © 2026 Mashq</p>
    </footer>`;
}

export function pageBody(id: string) {
  const p = page(id);
  return `<header class="topbar">
      <div class="topbar-in">
        <a href="/" class="brand" aria-label="{{common.homeAria}}">{{logo}}</a>
        <nav class="topbar-extra"><a href="/mcqs/" class="btn">Open Mashq</a></nav>
      </div>
    </header>
    <main class="page narrow prose">
      <h1>${escape(p.h1)}</h1>
      ${p.lead ? `<p class="lead">${inline(p.lead)}</p>` : ''}
      ${p.calculator ? `<div id="calculator" class="calculator" data-id="${p.calculator}"><noscript><p>The calculator needs JavaScript. The formula is below.</p></noscript></div>` : ''}
      ${p.sections.map(s => `<section><h2>${escape(s.h)}</h2>${s.body.map(block).join('')}</section>`).join('\n      ')}
      ${p.licences ? licences() : ''}
    </main>
    ${footer()}`;
}

/* ------------------------------------------------------------ licences */

const USED: { name: string; pkg: string; licence: string; what: string }[] = [
  { name: 'Preact', pkg: 'preact', licence: 'MIT', what: 'draws the screens' },
  { name: 'Dexie.js', pkg: 'dexie', licence: 'Apache 2.0', what: 'saves data in the browser' },
  { name: 'KaTeX', pkg: 'katex', licence: 'MIT', what: 'draws maths, with its own fonts' },
  { name: 'jsonrepair', pkg: 'jsonrepair', licence: 'ISC', what: 'repairs broken JSON' },
  { name: 'lz-string', pkg: 'lz-string', licence: 'MIT', what: 'shortens shared links' },
  { name: 'QR Code Generator', pkg: 'qrcode-generator', licence: 'MIT', what: 'draws QR codes' },
  { name: 'Workbox', pkg: 'workbox-build', licence: 'MIT', what: 'keeps Mashq working offline' },
  { name: 'Alegreya Sans', pkg: '@fontsource/alegreya-sans', licence: 'SIL OFL 1.1', what: 'headings' },
  { name: 'Andika', pkg: '@fontsource/andika', licence: 'SIL OFL 1.1', what: 'text' },
  { name: 'Noto Nastaliq Urdu', pkg: '@fontsource/noto-nastaliq-urdu', licence: 'SIL OFL 1.1', what: 'Urdu' },
  { name: 'Caveat', pkg: '@fontsource/caveat', licence: 'SIL OFL 1.1', what: 'Notebook headings' },
  { name: 'Patrick Hand', pkg: '@fontsource/patrick-hand', licence: 'SIL OFL 1.1', what: 'Notebook text' },
];
/** Packages that ship without their licence file. */
const MISSING: Record<string, string> = {
  'qrcode-generator': `Copyright (c) 2009 Kazuhiko Arase

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`,
};

function licences() {
  const item = (u: (typeof USED)[number]) => {
    const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt'].map(n => `node_modules/${u.pkg}/${n}`).find(existsSync);
    const text = file ? readFileSync(file, 'utf8').trim() : MISSING[u.pkg];
    if (!text) throw new Error(`No licence text for ${u.pkg}: add it to src/site/render.ts`);
    return `<details><summary>${escape(u.name)} <span class="muted small">${u.licence} · ${u.what}</span></summary><pre dir="ltr">${escape(text)}</pre></details>`;
  };
  return `<section><h2>Software and fonts</h2>${USED.map(item).join('')}</section>`;
}

/** Every address search engines should know. */
export const sitemap = () =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', 'mcqs/', ...PAGES.map(p => p.id + '/')].map(p => `  <url><loc>${SITE}/${p}</loc></url>`).join('\n')}
</urlset>
`;
