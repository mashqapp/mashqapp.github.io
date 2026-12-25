// The rules in DESIGN.md that a machine can check: one source of colour, matching dark copies, readable contrast.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = join(__dirname);
const read = (f: string) => readFileSync(join(src, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const css = read('tokens.css');
const tokens = css;
const vars = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
const block = (head: string, css = tokens) => {
  const from = css.indexOf(head);
  if (from < 0) throw new Error('missing ' + head);
  return vars(css.slice(from, css.indexOf('}', from)));
};
const light = block(':root {');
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

describe('skins', () => {
  const colours = (set: Record<string, string>) => Object.keys(set).filter(k => /^(#|rgb)/.test(set[k]) || k === 'float');
  for (const { id, dark: hasDark } of [{ id: 'default', dark: true }, { id: 'nust', dark: false }]) {
    it(`${id}: readable, and only changes tokens that exist`, () => {
      const file = read(`skins/${id}/tokens.css`);
      const own = block(`.skin-${id} {`, file);
      // A skin may add colours of its own, named after it.
      expect(Object.keys(own).filter(k => !(k in light) && !k.startsWith(`${id}-`))).toEqual([]);
      expect(lowPairs({ ...light, ...own })).toEqual([]);
      if (hasDark) {
        const night = block(`:root[data-theme='dark'] .skin-${id}`, file);
        expect(block(`:root:not([data-theme='light']) .skin-${id}`, file)).toEqual(night);
        expect(Object.keys(night).sort()).toEqual(Object.keys(own).sort());
        expect(lowPairs({ ...light, ...dark, ...night })).toEqual([]);
      } else {
        // No dark version: it must set every colour, or the app's dark ones show through.
        expect(colours(dark).filter(k => !(k in own))).toEqual([]);
      }
    });
  }
  it('is the whole list', () => {
    expect(readdirSync(join(src, 'skins'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort()).toEqual(['default', 'nust']);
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

  it('uses the paper colour for the browser bar', () => {
    const js = readFileSync(join(src, 'lib', 'appearance.ts'), 'utf8');
    expect(js).toContain(`dark ? '${dark.paper}' : '${light.paper}'`);
    expect(readFileSync(join(src, '..', 'index.html'), 'utf8')).toContain(`name="theme-color" content="${light.paper}"`);
  });

  it('uses the same colours in the app icon files', () => {
    const read = (f: string) => readFileSync(join(src, '..', 'public', f), 'utf8');
    const app = JSON.parse(read('manifest.webmanifest'));
    expect([app.theme_color, app.background_color]).toEqual([light.paper, light.paper]);
    for (const c of [light.ink, light['on-ink'], dark.ink, dark['on-ink']]) expect(read('favicon.svg')).toContain(c);
    for (const i of app.icons) expect(readFileSync(join(src, '..', 'public', i.src)).length).toBeGreaterThan(500);
  });

  it('defines every variable the styles use', () => {
    const styles = readFileSync(join(src, 'styles.css'), 'utf8');
    const local = new Set(Object.keys({ ...vars(styles), ...vars(read('skins/nust/tokens.css')) }));
    const used = new Set([...[styles, read('skins/default/skin.css'), read('skins/nust/skin.css')].join('').matchAll(/var\(--([\w-]+)/g)].map(m => m[1]));
    expect([...used].filter(v => !(v in light) && !local.has(v))).toEqual([]);
  });
});
