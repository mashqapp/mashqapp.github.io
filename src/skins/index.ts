// The list of skins: looks for the test page only (docs/MASTER-PROMPT.md, step 5). Site themes are in src/themes.
// `default` draws the test in the site's theme; the id is in saved settings and backups, so it stays. To add one: a folder with tokens.css and its component,
// a row here, and its name and help in strings. Tokens load with the app so previews can use them; the component,
// its styles and its fonts load only when a test opens in that skin.
import type { FunctionComponent } from 'preact';
import type { Test } from '../lib/engine';
import './nust/tokens.css';
import './paper/tokens.css';

export interface Skin {
  id: 'default' | 'nust' | 'paper';
  /** Follows light and dark. Otherwise it always looks the same. */
  dark: boolean;
  /** Every question on one scrolling page, or one at a time. */
  view: 'scroll' | 'one';
  load: () => Promise<{ default: FunctionComponent<{ test: Test }> }>;
}

export const SKINS: Skin[] = [
  { id: 'default', dark: true, view: 'scroll', load: () => import('./default') },
  { id: 'nust', dark: false, view: 'one', load: () => import('./nust') },
  // Chosen when a test starts and kept on the attempt (`paper`), because its rule is part of the test.
  { id: 'paper', dark: false, view: 'scroll', load: () => import('./paper') },
];

/** An unknown id (from a newer Mashq's backup) shows as `default`, which is "Same as the site". */
export const skinOf = (id: string | undefined): Skin => SKINS.find(s => s.id === id) ?? SKINS[0];
