// Text → safe HTML: $latex$, $$display$$, **bold**, ~CH4~ (digits become subscripts), line breaks.
import katex from 'katex';
import 'katex/dist/katex.min.css';

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function inline(s: string): string {
  let out = esc(s);
  out = out.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  out = out.replace(/~([^~\s][^~]*?)~/g, (_, f: string) => f.replace(/(\d+)/g, '<sub>$1</sub>'));
  return out.replace(/\n/g, '<br>');
}

function tex(src: string, display: boolean): string {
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
  // $$…$$ first, then $…$ (no newline inside, not "$5 and $10" style: content must not start/end with a space).
  const re = /\$\$([\s\S]+?)\$\$|\$([^\s$](?:[^$\n]*?[^\s$])?)\$/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    html += inline(text.slice(last, m.index));
    html += m[1] !== undefined ? tex(m[1], true) : tex(m[2], false);
    last = re.lastIndex;
  }
  html += inline(text.slice(last));
  if (cache.size > 2000) cache.clear();
  cache.set(text, html);
  return html;
}

/** Plain text for prompts and titles. */
export function plain(text: string): string {
  return text.replace(/\*\*/g, '');
}
