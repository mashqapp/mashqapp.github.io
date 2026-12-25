// Finding questions on a scrolling page. Pure, so it can be tested without a browser.

export interface Spot {
  /** Top edge on screen, measured from where a question sits after a jump (0 = already there). */
  top: number;
  open: boolean;
}

const SLACK = 8;

/**
 * The unanswered question to jump to: the first one below the top of the screen, or the nearest one above it.
 * `cursor` is where the last jump went, while the student hasn't scrolled since: near the end of the page a
 * question can't reach the top, and position alone would keep finding the same one.
 */
export function nextOpen(spots: Spot[], dir: 1 | -1, cursor: number | null): number | null {
  const ahead = (s: Spot, i: number) => (cursor !== null ? (i - cursor) * dir > 0 : s.top * dir > SLACK);
  const found = spots.map((s, i) => (s.open && ahead(s, i) ? i : -1)).filter(i => i >= 0);
  if (!found.length) return null;
  return dir === 1 ? found[0] : found[found.length - 1];
}

/** The question the keyboard acts on when none was chosen yet: the first whose top is on screen, else the one filling it. */
export function onScreen(spots: Spot[]): number {
  const i = spots.findIndex(s => s.top >= -SLACK);
  return i === -1 ? spots.length - 1 : i;
}
