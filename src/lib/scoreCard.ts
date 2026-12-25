// The score as a picture for WhatsApp status and Instagram stories (1080 × 1920), drawn in the browser.
// It gets only what is in ScoreCard: no questions, options or answers can end up on it.
import { LOGO_BOX, LOGO_PATHS } from '../logoPaths';

export interface ScoreCard {
  title: string;
  pct: number;
  /** e.g. "42 of 50 correct" */
  line: string;
  /** e.g. "Test · 24 December 2026" */
  meta: string;
  subjects: { name: string; pct: number }[];
  tagline: string;
  site: string;
}

export const CARD = { width: 1080, height: 1920 };
const MAX_SUBJECTS = 5;

/** Split text into lines that fit. A word longer than a line is broken; text past the last line ends in "…". */
export function wrapText(text: string, fits: (s: string) => boolean, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (let word of text.trim().split(/\s+/)) {
    if (line && fits(line + ' ' + word)) {
      line += ' ' + word;
      continue;
    }
    if (line) lines.push(line);
    while (!fits(word) && [...word].length > 1) {
      const chars = [...word];
      let n = chars.length - 1;
      while (n > 1 && !fits(chars.slice(0, n).join(''))) n--;
      lines.push(chars.slice(0, n).join(''));
      word = chars.slice(n).join('');
    }
    line = word;
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  let last = lines[maxLines - 1];
  while (last && !fits(last + '…')) last = [...last].slice(0, -1).join('');
  return [...lines.slice(0, maxLines - 1), last.trimEnd() + '…'];
}

export async function drawScoreCard(c: ScoreCard): Promise<Blob> {
  // Always Mashq green, whatever the site's theme: the picture is seen by people who don't have Mashq yet.
  const swatch = document.body.appendChild(Object.assign(document.createElement('i'), { hidden: true }));
  swatch.dataset.look = 'mashq';
  const css = getComputedStyle(swatch);
  const tokens = Object.fromEntries(
    ['--font-head', '--font-body', '--font-urdu', '--paper', '--ink', '--line', '--muted', '--accent', ...LOGO_PATHS.map(([name]) => name)].map(name => [name, css.getPropertyValue(name).trim()]),
  );
  swatch.remove();
  const token = (name: string) => tokens[name];
  // The Urdu font comes along in both, for titles in Urdu.
  const head = (px: number) => `800 ${px}px ${token('--font-head')}, ${token('--font-urdu')}`;
  const body = (px: number, weight = 400) => `${weight} ${px}px ${token('--font-body')}, ${token('--font-urdu')}`;
  const words = [c.title, c.line, c.meta, c.tagline, c.site, ...c.subjects.map(s => s.name)].join(' ') + '0123456789%';
  // Fonts load only when used; a canvas doesn't wait for them by itself.
  await Promise.all([head(64), body(40), body(40, 700)].map(f => document.fonts.load(f, words).catch(() => [])));

  const canvas = document.createElement('canvas');
  canvas.width = CARD.width;
  canvas.height = CARD.height;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('no canvas');
  const mid = CARD.width / 2;
  const text = (s: string, x: number, y: number, font: string, colour: string, align: CanvasTextAlign = 'center') => {
    g.font = font;
    g.fillStyle = token(colour);
    g.textAlign = align;
    g.fillText(s, x, y);
  };
  g.textBaseline = 'alphabetic';
  g.fillStyle = token('--paper');
  g.fillRect(0, 0, CARD.width, CARD.height);

  // Apps cover the top and bottom of a story, so everything stays between 230 and 1680.
  const logoH = 96;
  const k = logoH / LOGO_BOX.height;
  g.save();
  g.translate(mid - (LOGO_BOX.width * k) / 2, 230);
  g.scale(k, k);
  g.translate(-LOGO_BOX.x, -LOGO_BOX.y);
  for (const [colour, d] of LOGO_PATHS) {
    g.fillStyle = token(colour);
    g.fill(new Path2D(d));
  }
  g.restore();

  g.font = head(68);
  const lines = wrapText(c.title, s => g.measureText(s).width <= 880, 2);
  const subjects = c.subjects.slice(0, MAX_SUBJECTS);
  let y = subjects.length ? 440 : 520;
  for (const l of lines) text(l, mid, y, head(68), '--ink'), (y += 84);

  const r = subjects.length ? 200 : 260;
  const cy = y + r + 10;
  g.lineWidth = 36;
  g.lineCap = 'round';
  const arc = (part: number, colour: string) => {
    g.beginPath();
    g.strokeStyle = token(colour);
    g.arc(mid, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part);
    g.stroke();
  };
  arc(1, '--line');
  if (c.pct > 0) arc(c.pct / 100, '--ink');
  text(`${c.pct}%`, mid, cy + r * 0.21, body(r * 0.6, 700), '--ink');

  y = cy + r + 110;
  text(c.line, mid, y, body(48, 700), '--ink');
  text(c.meta, mid, y + 62, body(36), '--muted');

  y += 150;
  const left = 150;
  const right = CARD.width - 150;
  for (const s of subjects) {
    g.font = body(36, 700);
    const [name] = wrapText(s.name, v => g.measureText(v).width <= right - left - 140, 1);
    text(name, left, y, body(36, 700), '--ink', 'left');
    text(`${s.pct}%`, right, y, body(36, 700), '--ink', 'right');
    g.lineWidth = 14;
    for (const [part, colour] of [[1, '--line'], [s.pct / 100, '--ink']] as const) {
      if (!part) continue;
      g.beginPath();
      g.strokeStyle = token(colour);
      g.moveTo(left + 7, y + 28);
      g.lineTo(left + 7 + (right - left - 14) * part, y + 28);
      g.stroke();
    }
    y += 96;
  }

  text(c.tagline, mid, 1610, head(46), '--muted');
  text(c.site, mid, 1674, body(38, 700), '--accent');
  return new Promise((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
}
