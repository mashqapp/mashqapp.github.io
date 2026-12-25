// The list of skins (docs/MASTER-PROMPT.md, step 5). To add one: a folder with tokens.css and its component,
// a row here, and its name and help in strings. Tokens load with the app so previews can use them; the component,
// its styles and its fonts load only when a test opens in that skin.
import type { FunctionComponent } from 'preact';
import type { Test } from '../lib/engine';
import './default/tokens.css';
import './nust/tokens.css';

export interface Skin {
  id: 'default' | 'nust';
  /** Has its own dark colours. Otherwise it looks the same in both themes. */
  dark: boolean;
  /** Every question on one scrolling page, or one at a time. */
  view: 'scroll' | 'one';
  load: () => Promise<{ default: FunctionComponent<{ test: Test }> }>;
}

export const SKINS: Skin[] = [
  { id: 'default', dark: true, view: 'scroll', load: () => import('./default') },
  { id: 'nust', dark: false, view: 'one', load: () => import('./nust') },
];

/** An unknown id (from a newer Mashq's backup) shows as Default. */
export const skinOf = (id: string | undefined): Skin => SKINS.find(s => s.id === id) ?? SKINS[0];
