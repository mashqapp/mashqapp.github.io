// Small shared UI pieces: router, toast, dialog, rich text, icons.
import { Logo } from './logo';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { hasMath, mathReady, onMathReady, rich } from './lib/rich';
import { copyText } from './lib/clipboard';
import { t } from './strings';

/* ---------------------------------------------------------------- router */

export function useRoute(): string[] {
  // A pasted or hostile link may hold a broken %-escape; keep that part as written instead of crashing.
  const safe = (s: string) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  };
  const read = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(safe);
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
      // The same message again replaces the old one instead of stacking over the page.
      setItems(xs => [...xs.filter(x => x.msg !== msg).slice(-2), { id, msg }]);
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

export async function copyWithToast(text: string, done = t.common.copied) {
  const ok = await copyText(text);
  toast(ok ? done : t.common.copyFailed);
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
  /** For a dialog that only tells something. */
  hideCancel?: boolean;
  /** Keeps the confirm button off until, for example, a confirmation word is typed. */
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  // Before paint, so Esc works the moment the dialog appears.
  useLayoutEffect(() => {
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
          {!props.hideCancel && (
            <button class="btn ghost" onClick={props.onCancel}>
              {props.cancel ?? t.common.cancel}
            </button>
          )}
          <button class={'btn ' + (props.danger ? 'danger' : 'primary')} onClick={props.onConfirm} disabled={props.confirmDisabled} autoFocus={!props.confirmDisabled}>
            {props.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- rich text */

const RTL_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** Rich text. Urdu/Arabic is shown right-to-left in Nastaliq; mixed text follows its first strong letter (dir="auto"). */
export function Rich({ text, as = 'span', class: cls }: { text: string | null | undefined; as?: 'span' | 'div'; class?: string }) {
  const Tag = as;
  const urdu = !!text && RTL_SCRIPT.test(text);
  // Re-render once the maths renderer has loaded.
  const [, setReady] = useState(mathReady());
  const needsMath = hasMath(text) && !mathReady();
  useEffect(() => (needsMath ? onMathReady(() => setReady(true)) : undefined), [needsMath]);
  return <Tag class={[cls, urdu && 'ur'].filter(Boolean).join(' ') || undefined} dir="auto" dangerouslySetInnerHTML={{ __html: rich(text) }} />;
}

/* ----------------------------------------------------------------- misc */

export function fmtTime(sec: number): string {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0');
}

/** A plain date such as 2026-12-26, written out. */
export const longDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export function fmtDate(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const same = d.toDateString() === today.toDateString();
  return same
    ? t.common.today + ' ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString([], { day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

/** Problem levels differ by shape as well as colour. Same grid and stroke as the other icons (see DESIGN.md). */
export function IssueIcon({ level }: { level: 'block' | 'major' | 'minor' }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      {level === 'major' ? <path d="M12 3.5 2.5 20h19zM12 10v4M12 17v.01" /> : <circle cx="12" cy="12" r="9" />}
      {level === 'block' && <path d="m9 9 6 6M15 9l-6 6" />}
      {level === 'minor' && <path d="M12 11v5M12 8v.01" />}
    </svg>
  );
}

/** Tick or cross on a marked option, so right and wrong never depend on colour. */
export function Verdict({ right }: { right: boolean }) {
  return (
    <svg class="verdict" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label={right ? t.take.rightAnswer : t.take.wrongAnswer}>
      <path d={right ? 'm5 13 4.5 5L19 6.5' : 'm6.5 6.5 11 11M17.5 6.5l-11 11'} />
    </svg>
  );
}

export function Header({ children }: { children?: ComponentChildren }) {
  const home = useRoute().length === 0;
  return (
    <header class="topbar">
      <div class="topbar-in">
        <a href="/" class="brand" aria-label={t.common.homeAria}>
          <Logo height={30} />
        </a>
        <div class="topbar-extra">
          {children}
          {!children && (
            <a href="#/" class="btn ghost icon" aria-label={t.common.home} title={t.common.home} aria-current={home ? 'page' : undefined}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5.5h4V20" />
              </svg>
            </a>
          )}
          {!children && (
            <a href="#/progress" class="btn ghost icon" aria-label={t.progress.title} title={t.progress.title}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 20h16M7 16v-4M12 16V5M17 16V9" />
              </svg>
            </a>
          )}
          {!children && (
            <a href="#/settings" class="btn ghost icon" aria-label={t.common.settings} title={t.common.settings}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
              </svg>
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
