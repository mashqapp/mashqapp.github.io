// The rules in DESIGN.md that a machine can check: one source of colour, matching dark copies, readable contrast.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = join(__dirname);
const read = (f: string) => readFileSync(join(src, f), 'utf8').replaceAll('\r\n', '\n').replace(/\/\*[\s\S]*?\*\//g, '');
const css = read('tokens.css');
const tokens = css;
const vars = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
const block = (head: string, css = tokens) => {
  const from = css.indexOf(head);
  if (from < 0) throw new Error('missing ' + head);
  return vars(css.slice(from, css.indexOf('}', from)));
};
const light = block(":root,\n[data-look='mashq'] {");
const dark = block(":root[data-theme='dark']");
const deviceDark = block(":root:not([data-theme='light'])");

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// [text, background] pairs the app really uses
const TEXT: [string, string][] = [
  ...['paper', 'card', 'ink-soft', 'accent-soft', 'tint', 'good-soft', 'bad-soft', 'warn-soft'].map(b => ['ink', b] as [string, string]),
  ...['paper', 'card', 'warn-soft', 'accent-soft', 'line'].map(b => ['muted', b] as [string, string]),
  ...['paper', 'card'].map(b => ['accent', b] as [string, string]),
  ...['good', 'bad', 'warn'].flatMap(c => [[c, c + '-soft'], [c, 'card'], [c, 'paper']] as [string, string][]),
  ['accent-ink', 'accent'],
  ['good-ink', 'good'],
  ['bad-ink', 'bad'],
  ['paper', 'ink'],
  ['on-ink', 'ink'],
];
const SHAPES: [string, string][] = [['edge', 'card'], ['edge', 'paper'], ['focus', 'paper'], ['focus', 'card']];

// `muted` on `line` is a chart track, which never appears inside a test.
const lowPairs = (set: Record<string, string>) =>
  [...TEXT.filter(([a, b]) => b !== 'line' && contrast(set[a], set[b]) < 4.5), ...SHAPES.filter(([a, b]) => contrast(set[a], set[b]) < 3)].map(([a, b]) => `${a} on ${b}: ${contrast(set[a], set[b]).toFixed(2)}`);

const THEMES = ['minimal', 'notebook'];
const themeSets = (id: string) => {
  const file = read(`themes/${id}/tokens.css`);
  const day = block(`[data-look='${id}'] {`, file);
  const night = block(`:root[data-theme='dark'][data-look='${id}']`, file);
  return { day, night, device: block(`:root:not([data-theme='light'])[data-look='${id}']`, file), all: vars(file) };
};

describe('site themes', () => {
  for (const id of THEMES) {
    it(`${id}: readable in light and dark, on every page`, () => {
      const { day, night, device, all } = themeSets(id);
      expect(Object.keys(all).filter(k => !(k in light))).toEqual([]);
      expect(device).toEqual(night);
      // A colour set for light only would beat the dark one.
      expect(Object.keys(night).sort()).toEqual(Object.keys(day).sort());
      // The logo is green everywhere (docs/BRAND.md).
      expect(Object.keys(all).filter(k => k.startsWith('logo'))).toEqual([]);
      for (const set of [{ ...light, ...day }, { ...light, ...dark, ...night }]) {
        expect(lowPairs(set)).toEqual([]);
        expect(contrast(set.muted, set.line)).toBeGreaterThanOrEqual(4.5); // chart tracks and tags
      }
    });
  }
  it('is the whole list', () => {
    const ids = readdirSync(join(src, 'themes'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort();
    expect(ids).toEqual(THEMES);
    expect(readFileSync(join(src, 'themes', 'index.ts'), 'utf8')).toContain("['mashq', 'notebook', 'minimal']");
  });
});

describe('skins', () => {
  const colours = (set: Record<string, string>) => Object.keys(set).filter(k => /^(#|rgb)/.test(set[k]) || k === 'float');
  for (const id of ['nust', 'paper']) {
    it(`${id}: readable, only changes tokens that exist, and no theme shows through`, () => {
      const own = block(`.skin-${id} {`, read(`skins/${id}/tokens.css`));
      // A skin may add colours of its own, named after it.
      expect(Object.keys(own).filter(k => !(k in light) && !k.startsWith(`${id}-`))).toEqual([]);
      expect(lowPairs({ ...light, ...own })).toEqual([]);
      // It has one look, so it must set every colour, and everything else that any theme changes.
      expect(colours(dark).filter(k => !(k in own))).toEqual([]);
      expect(THEMES.flatMap(t => Object.keys(themeSets(t).all)).filter(k => !(k in own))).toEqual([]);
    });
  }
  it('is the whole list', () => {
    expect(readdirSync(join(src, 'skins'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort()).toEqual(['default', 'nust', 'paper']);
  });
});

describe('design tokens', () => {
  it('keeps the two dark copies the same, and changes only tokens that light has', () => {
    expect(deviceDark).toEqual(dark);
    expect(Object.keys(dark).filter(k => !(k in light))).toEqual([]);
  });

  for (const [name, set] of [['light', light], ['dark', { ...light, ...dark }]] as const) {
    it(`${name}: text reaches 4.5:1 and edges reach 3:1`, () => {
      const low = [
        ...TEXT.filter(([a, b]) => contrast(set[a], set[b]) < 4.5),
        ...SHAPES.filter(([a, b]) => contrast(set[a], set[b]) < 3),
      ].map(([a, b]) => `${a} on ${b}: ${contrast(set[a], set[b]).toFixed(2)}`);
      expect(low).toEqual([]);
    });
  }

  it('has no colour outside tokens.css', () => {
    const files = (readdirSync(src, { recursive: true }) as string[]).filter(f => /\.(css|tsx?)$/.test(f) && !/\.test\.ts$|tokens\.css$/.test(f));
    const found = files.flatMap(f =>
      readFileSync(join(src, f), 'utf8')
        .split(/\r?\n/)
        .filter(l => /['":\s(](#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8})\b(?!\/)|\b(rgba?|hsla?|oklch)\(/i.test(l))
        // The browser's own bar can't read CSS variables; the next test keeps it in step.
        .filter(l => !l.includes('theme-color'))
        .map(l => f + ': ' + l.trim()),
    );
    expect(found).toEqual([]);
  });

  // Other themes: appearance.ts reads the page colour itself (tests/e2e/themes.spec.ts).
  it('starts with the default paper colour in the browser bar', () => {
    expect(readFileSync(join(src, '..', 'head.html'), 'utf8')).toContain(`name="theme-color" content="${light.paper}"`);
  });

  it('uses the same colours in the app icon files', () => {
    const read = (f: string) => readFileSync(join(src, '..', 'public', f), 'utf8');
    const app = JSON.parse(read('manifest.webmanifest'));
    expect([app.theme_color, app.background_color]).toEqual([light.paper, light.paper]);
    for (const c of [light.logo, light['logo-tick'], dark.logo, dark['logo-tick']]) expect(read('favicon.svg')).toContain(c);
    for (const i of app.icons) expect(readFileSync(join(src, '..', 'public', i.src)).length).toBeGreaterThan(500);
  });

  it('defines every variable the styles use', () => {
    const styles = readFileSync(join(src, 'styles.css'), 'utf8');
    const local = new Set(Object.keys({ ...vars(styles), ...vars(read('skins/nust/tokens.css')), ...vars(read('skins/paper/tokens.css')) }));
    const used = new Set([...[styles, read('landing.css'), read('skins/default/notebook.css'), read('skins/nust/skin.css'), read('skins/paper/paper.css'), ...THEMES.map(t => read(`themes/${t}/theme.css`))].join('').matchAll(/var\(--([\w-]+)/g)].map(m => m[1]));
    expect([...used].filter(v => !(v in light) && !local.has(v))).toEqual([]);
  });
});
