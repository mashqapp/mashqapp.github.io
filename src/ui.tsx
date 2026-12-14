// Small shared UI pieces: router, toast, dialog, rich text, icons.
import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { rich } from './lib/rich';
import { copyText } from './lib/clipboard';

/* ---------------------------------------------------------------- router */

export function useRoute(): string[] {
  const read = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return route;
}

export const go = (...parts: string[]) => {
  location.hash = '#/' + parts.map(encodeURIComponent).join('/');
};

/* ----------------------------------------------------------------- toast */

let pushToast: (msg: string) => void = () => {};
export const toast = (msg: string) => pushToast(msg);

export function Toasts() {
  const [items, setItems] = useState<{ id: number; msg: string }[]>([]);
  useEffect(() => {
    let n = 0;
    pushToast = msg => {
      const id = ++n;
      setItems(xs => [...xs.slice(-2), { id, msg }]);
      setTimeout(() => setItems(xs => xs.filter(x => x.id !== id)), 2600);
    };
  }, []);
  return (
    <div class="toasts" role="status" aria-live="polite">
      {items.map(t => (
        <div key={t.id} class="toast">
          {t.msg}
        </div>
      ))}
    </div>
  );
}

export async function copyWithToast(text: string, what = 'Copied') {
  const ok = await copyText(text);
  toast(ok ? `${what} — paste it into your AI` : "Couldn't copy. Select the text and copy it yourself.");
  return ok;
}

/* ---------------------------------------------------------------- dialog */

export function Dialog(props: {
  open: boolean;
  title: string;
  children?: ComponentChildren;
  confirm: string;
  cancel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!props.open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && props.onCancel();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [props.open]);
  if (!props.open) return null;
  return (
    <div class="scrim" onClick={e => e.target === e.currentTarget && props.onCancel()}>
      <div class="dialog" role="dialog" aria-modal="true" aria-label={props.title}>
        <h2>{props.title}</h2>
        {props.children}
        <div class="row end">
          <button class="btn ghost" onClick={props.onCancel}>
            {props.cancel ?? 'Cancel'}
          </button>
          <button class={'btn ' + (props.danger ? 'danger' : 'primary')} onClick={props.onConfirm} autoFocus>
            {props.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- rich text */

export function Rich({ text, as = 'span', class: cls }: { text: string | null | undefined; as?: 'span' | 'div'; class?: string }) {
  const Tag = as;
  return <Tag class={cls} dangerouslySetInnerHTML={{ __html: rich(text) }} />;
}

/* ----------------------------------------------------------------- misc */

export function fmtTime(sec: number): string {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0');
}

export function fmtDate(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const same = d.toDateString() === today.toDateString();
  return same
    ? 'Today ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString([], { day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg class="logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="var(--accent)" />
      <path d="M18 33l9 9 19-20" fill="none" stroke="var(--paper)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

export function Header({ children }: { children?: ComponentChildren }) {
  return (
    <header class="topbar">
      <div class="topbar-in">
        <a href="#/" class="brand" aria-label="Mashq home">
          <Logo size={28} />
          <span>Mashq</span>
        </a>
        <div class="topbar-extra">{children}</div>
      </div>
    </header>
  );
}
