/// <reference types="vitest/config" />
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin, type ViteDevServer } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { parseQuestions } from './src/lib/parse.ts';
import { LOGO_BOX, LOGO_PATHS } from './src/logoPaths.ts';
import { PAGES } from './src/site/pages.ts';
import { escape, footer, pageBody, pageHead, sitemap } from './src/site/render.ts';
import { en } from './src/strings/en.ts';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

/** `virtual:library`: a small list of the ready-made tests in library/. The questions stay in their own files until opened. */
function libraryPlugin(): Plugin {
  const root = fileURLToPath(new URL('./library/', import.meta.url));
  return {
    name: 'mashq-library',
    resolveId: id => (id === 'virtual:library' ? '\0' + id : undefined),
    load(id) {
      if (id !== '\0virtual:library') return;
      const files = (readdirSync(root, { recursive: true }) as string[])
        .map(f => f.replaceAll('\\', '/'))
        .filter(f => /^[^/]+\/[^/]+\/[^/]+\.(json|txt)$/.test(f))
        .sort();
      const tests = files.map(f => {
        this.addWatchFile(root + f);
        const { quiz, issues } = parseQuestions(readFileSync(root + f, 'utf8'));
        const bad = issues.filter(i => i.level !== 'minor');
        if (bad.length) this.error(`library/${f}: ${bad.map(i => (i.n ? `Q${i.n}: ` : '') + i.msg).join('; ')}`);
        const [collection, subject] = f.split('/');
        const names = [...new Set(quiz.questions.map(q => q.section).filter(Boolean))];
        const sections = names.length > 1 ? names.map(name => ({ name, count: quiz.questions.filter(q => q.section === name).length })) : [];
        const meta = { collection, subject: quiz.subject ?? subject, title: quiz.title, subtitle: quiz.subtitle, count: quiz.questions.length, sections };
        return `{ ...${JSON.stringify(meta)}, load: () => import(${JSON.stringify(`/library/${f}?raw`)}) }`;
      });
      return `export const tests = [${tests.join(',\n')}];`;
    },
  };
}

/**
 * Fills in the HTML pages: head.html goes into each one, the public pages come from src/site/, and {{words}} from
 * src/strings/en.ts. Also writes sitemap.xml.
 */
function pagesPlugin(): Plugin {
  const headFile = fileURLToPath(new URL('./head.html', import.meta.url));
  const logo =
    `<svg class="logo" height="30" viewBox="${LOGO_BOX.x} ${LOGO_BOX.y} ${LOGO_BOX.width} ${LOGO_BOX.height}" aria-hidden="true">` +
    LOGO_PATHS.map(([token, d]) => `<path fill="var(${token})" d="${d}"/>`).join('') +
    '</svg>';
  const word = (path: string) => {
    if (path === 'logo') return logo;
    const text = path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en);
    if (typeof text !== 'string') throw new Error(`index.html: no text called ${path}`);
    return escape(text);
  };
  // GitHub Pages sends /mcqs to /mcqs/; do the same here, or the wrong page opens.
  const slash = (server: { middlewares: ViteDevServer['middlewares'] }) => {
    server.middlewares.use((req, res, next) => {
      if (/^\/mcqs(\?|$)/.test(req.url ?? '')) res.writeHead(301, { Location: req.url!.replace('/mcqs', '/mcqs/') }).end();
      else next();
    });
  };
  return {
    name: 'mashq-pages',
    configureServer: slash,
    configurePreviewServer: slash,
    transformIndexHtml: {
      order: 'pre',
      handler: html =>
        html
          .replace(/ *<!-- shared head -->\r?\n?/, () => readFileSync(headFile, 'utf8').replace(/^ *<!--.*-->\r?\n/, ''))
          .replace(/<!-- page head: (\S+) -->/, (_, id: string) => pageHead(id))
          .replace(/<!-- page body: (\S+) -->/, (_, id: string) => pageBody(id))
          .replace(/<!-- footer -->/, footer)
          .replace(/\{\{([\w.]+)\}\}/g, (_, path: string) => word(path)),
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() });
    },
  };
}

/**
 * The service worker (sw.js): copies of Mashq's own files, for use offline. It never touches saved data.
 * - A new version waits until the student asks for it (src/lib/offline.ts). No skipWaiting here.
 * - navigateFallback must stay null: with several pages, a fallback would answer /mcqs/ with the wrong one.
 * - The Urdu font (two files of 160 KB) is kept only once a question has needed it.
 */
const offline = () =>
  VitePWA({
    registerType: 'prompt',
    injectRegister: null,
    manifest: false,
    workbox: {
      navigateFallback: null,
      clientsClaim: true,
      inlineWorkboxRuntime: true,
      sourcemap: false,
      dontCacheBustURLsMatching: /^assets\//,
      globPatterns: ['**/*.{html,js,css,woff2,svg,png,webmanifest,jpg,webp}'],
      globIgnores: ['**/noto-nastaliq-urdu*', 'link-preview.png'],
      runtimeCaching: [{ urlPattern: /\/assets\/noto-nastaliq-urdu.*\.woff2$/, handler: 'CacheFirst', options: { cacheName: 'mashq-urdu-font' } }],
    },
  });

// mashqapp.github.io is a user site, so it is served from the domain root.
export default defineConfig({
  base: '/',
  plugins: [preact(), libraryPlugin(), pagesPlugin(), offline()],
  build: { rolldownOptions: { input: ['index.html', 'mcqs/index.html', ...PAGES.map(p => `${p.id}/index.html`)] } },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'),
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
