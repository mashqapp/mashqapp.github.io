// Light or dark, site theme (`look`), text size and test look (`skin`). Saved in IndexedDB (exported with preferences) and mirrored in localStorage
// so head.html can apply them before the first paint (no flash of the wrong theme).
import { themeOf } from '../themes';
import { paintBar } from './bar';
import { getSetting, setSetting } from './db';

/** Light or dark. The site theme is `look`: this name came first and is in saved settings. */
export type Theme = 'system' | 'light' | 'dark';
export type Size = 's' | 'm' | 'l' | 'xl';
export interface Appearance {
  theme: Theme;
  size: Size;
  /** A site theme from src/themes. An unknown one (from a newer Mashq) is kept, and shown as Mashq green. */
  look: string;
  /** The look of the test: a skin id from src/skins. An unknown one is kept, and shown as "Same as the site". */
  skin: string;
}

export const DEFAULT_APPEARANCE: Appearance = { theme: 'system', size: 'm', look: 'mashq', skin: 'default' };
const MIRROR = 'mashq.appearance';

export function applyAppearance(a: Appearance) {
  const root = document.documentElement;
  if (a.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = a.theme;
  if (a.size === 'm') delete root.dataset.size;
  else root.dataset.size = a.size;
  root.dataset.look = themeOf(a.look);
  paintBar();
}

function readMirror(): Partial<Appearance> | null {
  try {
    const raw = localStorage.getItem(MIRROR);
    return raw ? (JSON.parse(raw) as Partial<Appearance>) : null;
  } catch {
    return null;
  }
}

/**
 * The localStorage mirror is written instantly on every change, so it is the newest copy; the database write
 * may not have finished if the page was closed right after a change. Use the mirror when present and bring
 * the database up to date; fall back to the database (e.g. after an import, or if localStorage was cleared).
 */
export async function loadAppearance(): Promise<Appearance> {
  let mirror = readMirror();
  const stored = mirror ? null : await getSetting<Partial<Appearance>>('appearance', {});
  // The user may have changed a setting while the database was being read: their change wins.
  mirror ??= readMirror();
  const a = { ...DEFAULT_APPEARANCE, ...(mirror ?? stored ?? {}) };
  applyAppearance(a);
  if (mirror) await setSetting('appearance', a);
  else
    try {
      localStorage.setItem(MIRROR, JSON.stringify(a));
    } catch {
      /* private mode */
    }
  return a;
}

/**
 * After an import or a reset, the database is the truth: copy it into the mirror (which wins on load) and apply it.
 * Without this, a reload would bring back the old theme.
 */
export async function adoptStoredAppearance(): Promise<Appearance> {
  const a = { ...DEFAULT_APPEARANCE, ...(await getSetting<Partial<Appearance>>('appearance', {})) };
  applyAppearance(a);
  try {
    localStorage.setItem(MIRROR, JSON.stringify(a));
  } catch {
    /* private mode */
  }
  return a;
}

export async function saveAppearance(a: Appearance) {
  applyAppearance(a);
  try {
    localStorage.setItem(MIRROR, JSON.stringify(a));
  } catch {
    /* private mode */
  }
  await setSetting('appearance', a);
}
