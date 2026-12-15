// Text → safe HTML: $latex$, $$display$$, **bold**, ~CH4~ (digits become subscripts), line breaks.
// KaTeX (~270 KB) is loaded only when some text actually contains maths.
type Katex = typeof import('katex').default;

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function inline(s: string): string {
  let out = esc(s);
  out = out.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  out = out.replace(/~([^~\s][^~]*?)~/g, (_, f: string) => f.replace(/(\d+)/g, '<sub>$1</sub>'));
  return out.replace(/\n/g, '<br>');
}

// $$…$$ first, then $…$ (no newline inside; content must not start/end with a space, so "$5 and $10" stays text).
const MATH = /\$\$([\s\S]+?)\$\$|\$([^\s$](?:[^$\n]*?[^\s$])?)\$/g;

let katex: Katex | null = null;
let loading: Promise<void> | null = null;
const waiting = new Set<() => void>();

export function hasMath(text: string | null | undefined): boolean {
  if (!text) return false;
  MATH.lastIndex = 0;
  return MATH.test(text);
}

export const mathReady = () => katex !== null;

/** Start loading KaTeX; resolves when it is ready. */
export function loadMath(): Promise<void> {
  if (katex) return Promise.resolve();
  loading ??= Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(([m]) => {
    katex = m.default;
    cache.clear();
    waiting.forEach(fn => fn());
    waiting.clear();
  });
  return loading;
}

/** Call fn once KaTeX has loaded (used by <Rich> to re-render). Returns an unsubscribe function. */
export function onMathReady(fn: () => void): () => void {
  if (katex) {
    fn();
    return () => {};
  }
  waiting.add(fn);
  loadMath();
  return () => waiting.delete(fn);
}

function tex(src: string, display: boolean): string {
  if (!katex) return `<span class="tex-pending">${esc(display ? `$$${src}$$` : `$${src}$`)}</span>`;
  try {
    return katex.renderToString(src, { throwOnError: false, strict: false, displayMode: display, output: 'html' });
  } catch {
    return esc(src);
  }
}

const cache = new Map<string, string>();

export function rich(text: string | null | undefined): string {
  if (!text) return '';
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  let html = '';
  let last = 0;
  let math = false;
  let m: RegExpExecArray | null;
  MATH.lastIndex = 0;
  while ((m = MATH.exec(text))) {
    math = true;
    html += inline(text.slice(last, m.index));
    html += m[1] !== undefined ? tex(m[1], true) : tex(m[2], false);
    last = MATH.lastIndex;
  }
  html += inline(text.slice(last));
  // Don't cache placeholders; they are replaced once KaTeX arrives.
  if (!math || katex) {
    if (cache.size > 2000) cache.clear();
    cache.set(text, html);
  }
  return html;
}

/** Plain text for prompts and labels. */
export function plain(text: string): string {
  return text.replace(/\*\*/g, '');
}
