// The paste waiting to be imported, plus what Mashq already knows about it (from the prompt builder).
// Kept in sessionStorage so a reload on the import screen doesn't lose it.
import type { Marking, ParseResult, Quiz } from './types';

const TEXT = 'mashq.pending';
const META = 'mashq.pendingMeta';

export interface PendingMeta {
  title?: string;
  /** Seconds */
  time_limit?: number;
  exam?: string;
  subject?: string;
  /** The exam's marking, for a mock paper. */
  marking?: Marking;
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

/** The quiz to save from a paste. What the paste itself says wins over what the prompt builder knew. */
export function quizFromPaste(parsed: ParseResult['quiz'], meta: PendingMeta, id: string, title: string, now: string): Quiz {
  return {
    ...parsed,
    title,
    id,
    source: parsed.source ?? 'ai',
    ...(meta.time_limit && !parsed.time_limit ? { time_limit: meta.time_limit } : {}),
    ...(meta.exam && !parsed.exam ? { exam: meta.exam } : {}),
    ...(meta.subject && !parsed.subject ? { subject: meta.subject } : {}),
    ...(meta.marking && !parsed.marking ? { marking: meta.marking } : {}),
    created: now,
    updated: now,
  };
}

export function clearPending() {
  sessionStorage.removeItem(TEXT);
  sessionStorage.removeItem(META);
}
