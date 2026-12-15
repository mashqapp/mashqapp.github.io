// The paste waiting to be imported, plus what Mashq already knows about it (from the prompt builder).
// Kept in sessionStorage so a reload on the import screen doesn't lose it.
const TEXT = 'mashq.pending';
const META = 'mashq.pendingMeta';

export interface PendingMeta {
  title?: string;
  /** Seconds */
  time_limit?: number;
  exam?: string;
  subject?: string;
  /** How many questions the prompt asked for (warns when fewer arrive). */
  expected?: number;
}

export function getPendingText(): string {
  return sessionStorage.getItem(TEXT) ?? '';
}

export function getPendingMeta(): PendingMeta {
  try {
    return JSON.parse(sessionStorage.getItem(META) ?? '{}') as PendingMeta;
  } catch {
    return {};
  }
}

/** Draft text while typing; keeps any meta. */
export function setPendingText(text: string) {
  sessionStorage.setItem(TEXT, text);
}

export function setPending(text: string, meta: PendingMeta = {}) {
  sessionStorage.setItem(TEXT, text);
  sessionStorage.setItem(META, JSON.stringify(meta));
}

export function clearPending() {
  sessionStorage.removeItem(TEXT);
  sessionStorage.removeItem(META);
}
