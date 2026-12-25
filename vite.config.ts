/// <reference types="vitest/config" />
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin, type ViteDevServer } from 'vite';
import preact from '@preact/preset-vite';
import { parseQuestions } from './src/lib/parse';
import { LOGO_BOX, LOGO_PATHS } from './src/logoPaths';
import { en } from './src/strings/en';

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

/** Fills in the HTML pages: head.html goes into each one, and {{words}} come from src/strings/en.ts. */
function pagesPlugin(): Plugin {
  const headFile = fileURLToPath(new URL('./head.html', import.meta.url));
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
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
      handler: html => html.replace(/ *<!-- shared head -->\n?/, () => readFileSync(headFile, 'utf8').replace(/^ *<!--.*-->\r?\n/, '')).replace(/\{\{([\w.]+)\}\}/g, (_, path: string) => word(path)),
    },
  };
}

// mashqapp.github.io is a user site, so it is served from the domain root.
export default defineConfig({
  base: '/',
  plugins: [preact(), libraryPlugin(), pagesPlugin()],
  build: { rolldownOptions: { input: ['index.html', 'mcqs/index.html'] } },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'),
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
