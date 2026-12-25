// The list of site themes. A theme changes colours, corners, borders and the heading font on every page, never the layout.
// To add one: a folder with tokens.css (light and dark) and theme.css, a row here, and its name and help in strings.
// The test page can also have a look of its own: src/skins.
import '@fontsource/caveat/latin-700.css'; // the file itself is downloaded only where Notebook uses it
import './notebook/tokens.css';
import './notebook/theme.css';
import './minimal/tokens.css';
import './minimal/theme.css';

export const THEMES = ['mashq', 'notebook', 'minimal'] as const;
export type ThemeId = (typeof THEMES)[number];

/** An unknown id (from a newer Mashq's backup) shows as Mashq green. */
export const themeOf = (id: string | undefined): ThemeId => THEMES.find(t => t === id) ?? 'mashq';
