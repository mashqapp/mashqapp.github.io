/// <reference types="vitest/config" />
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { parseQuestions } from './src/lib/parse';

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

// mashqapp.github.io is a user site, so it is served from the domain root.
export default defineConfig({
  base: '/',
  plugins: [preact(), libraryPlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'),
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
