// Theme and text size. Saved in IndexedDB (exported with preferences) and mirrored in localStorage
// so index.html can apply them before the first paint (no flash of the wrong theme).
import { getSetting, setSetting } from './db';

export type Theme = 'system' | 'light' | 'dark';
export type Size = 's' | 'm' | 'l' | 'xl';
export interface Appearance {
  theme: Theme;
  size: Size;
}

export const DEFAULT_APPEARANCE: Appearance = { theme: 'system', size: 'm' };
const MIRROR = 'mashq.appearance';

export function applyAppearance(a: Appearance) {
  const root = document.documentElement;
  if (a.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = a.theme;
  if (a.size === 'm') delete root.dataset.size;
  else root.dataset.size = a.size;
  const dark = a.theme === 'dark' || (a.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#121212' : '#fdfbf5');
}

export async function loadAppearance(): Promise<Appearance> {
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
