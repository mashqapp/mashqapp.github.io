// Results and progress. Everything is worked out from the saved attempts each time, never from stored totals,
// so a changed answer key or a deleted quiz can't leave wrong numbers behind. Pure functions.
import { breakdown, gradeable } from './grade';
import type { Attempt, Quiz } from './types';

/** Fewer questions than this say nothing about a topic, so it is never called weak. */
export const MIN_SAMPLE = 5;
/** At or above this share right, a topic isn't called weak. */
export const FINE_FROM = 0.7;

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/* --------------------------------------------------------- by subject, topic */

export interface GroupScore {
  /** null = questions without a subject or topic. */
  name: string | null;
  correct: number;
  wrong: number;
  skipped: number;
  /** Scored questions: correct + wrong + skipped. */
  total: number;
}

/** Two spellings of the same name (case, spaces) are one group. */
export const keyOf = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
export const subjectOf = (quiz: Quiz, qi: number) => quiz.questions[qi]?.section?.trim() || quiz.subject?.trim() || null;

function addTo(groups: Map<string, GroupScore>, key: string, name: string | null, result: 'correct' | 'wrong' | 'skipped') {
  let g = groups.get(key);
  if (!g) groups.set(key, (g = { name, correct: 0, wrong: 0, skipped: 0, total: 0 }));
  g[result]++;
  g.total++;
}

/** Scored questions of an attempt, with how each went. */
function* scored(quiz: Quiz, attempt: Attempt) {
  for (const qi of attempt.order) {
    const q = quiz.questions[qi];
    if (!q || !gradeable(q)) continue;
    const choice = attempt.answers[qi]?.choice ?? null;
    yield { qi, q, result: choice === null ? ('skipped' as const) : choice === q.answer ? ('correct' as const) : ('wrong' as const) };
  }
}

/** Score per subject, in the order of the paper; unnamed questions last. */
export function bySubject(quiz: Quiz, attempt: Attempt): GroupScore[] {
  const groups = new Map<string, GroupScore>();
  for (const { qi, result } of [...scored(quiz, attempt)].sort((a, b) => a.qi - b.qi)) {
    const name = subjectOf(quiz, qi);
    addTo(groups, keyOf(name ?? ''), name, result);
  }
  return [...groups.values()].sort((a, b) => +(a.name === null) - +(b.name === null));
}

/** Score per topic, lowest first; unnamed questions last. The same topic name in two subjects stays apart. */
export function byTopic(quiz: Quiz, attempt: Attempt): GroupScore[] {
  const groups = new Map<string, GroupScore>();
  for (const { qi, q, result } of scored(quiz, attempt)) {
    const name = q.topic?.trim() || null;
    addTo(groups, name ? keyOf(subjectOf(quiz, qi) ?? '') + '\u0000' + keyOf(name) : '', name, result);
  }
  return [...groups.values()].sort((a, b) => +(a.name === null) - +(b.name === null) || a.correct / a.total - b.correct / b.total || b.total - a.total);
}

/** The group to work on next: the lowest score among groups with enough questions, or null when none is low. */
export function weakest(groups: GroupScore[]): GroupScore | null {
  return groups
    .filter(g => g.name !== null && g.total >= MIN_SAMPLE && g.correct / g.total < FINE_FROM)
    .reduce<GroupScore | null>((low, g) => (!low || g.correct / g.total < low.correct / low.total ? g : low), null);
}

/* ---------------------------------------------------------------- time */

/** The test clock when time was last given to a question: by an answer, or by moving on in a one-question skin. */
const lastBooked = (a: Attempt) => Math.max(a.booked_sec ?? 0, ...Object.values(a.answers).map(x => x.at_sec ?? 0));

/**
 * Seconds spent on a question when its answer changes at `now`: the time since the previous tap on any answer,
 * added to what it already had. When all questions share one page, the gap between taps is the honest measure;
 * one-question skins also book time as the student moves (`bookView`), so looking back counts for the right question.
 */
export function timeOnAnswer(attempt: Attempt, qi: number, now: number): number {
  return (attempt.answers[qi]?.time_sec ?? 0) + Math.max(0, now - lastBooked(attempt));
}

/** One question at a time: the time since the last booking goes to the question being left, and `qi` is on screen. */
export function bookView(attempt: Attempt, qi: number): Attempt {
  const from = attempt.current;
  if (from === qi) return attempt;
  const next: Attempt = { ...attempt, current: qi, booked_sec: attempt.seconds };
  const spent = attempt.seconds - lastBooked(attempt);
  if (from === undefined || spent <= 0) return next;
  const rec = attempt.answers[from] ?? { choice: null };
  return { ...next, answers: { ...attempt.answers, [from]: { ...rec, time_sec: (rec.time_sec ?? 0) + spent } } };
}

/** Seconds per answered question. Attempts from before times were saved are worked out from when each answer was tapped. */
export function answerTimes(attempt: Attempt): Map<number, number> {
  const times = new Map<number, number>();
  const answered = attempt.order
    .map(qi => ({ qi, a: attempt.answers[qi] }))
    .filter(x => x.a?.choice != null && x.a.at_sec !== undefined)
    .sort((x, y) => x.a.at_sec! - y.a.at_sec!);
  let last = 0;
  for (const { qi, a } of answered) {
    times.set(qi, a.time_sec ?? Math.max(0, a.at_sec! - last));
    last = a.at_sec!;
  }
  return times;
}

export interface Pace {
  /** The student's usual seconds per answer in this attempt (the median). */
  usual: number;
  /** Right, but took much longer than usual. */
  slowRight: number[];
  /** Wrong, and answered much faster than usual. */
  fastWrong: number[];
}

/** Compared with the student's own usual time, not a fixed limit. null when there is too little to compare. */
export function pace(quiz: Quiz, attempt: Attempt): Pace | null {
  const times = answerTimes(attempt);
  if (times.size < MIN_SAMPLE) return null;
  const sorted = [...times.values()].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const usual = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  if (usual < 3) return null; // tapped through, not a real pace
  const slowRight: number[] = [];
  const fastWrong: number[] = [];
  for (const { qi, result } of scored(quiz, attempt)) {
    const sec = times.get(qi);
    if (sec === undefined) continue;
    if (result === 'correct' && sec >= usual * 1.75 && sec >= usual + 10) slowRight.push(qi);
    if (result === 'wrong' && sec <= usual * 0.5) fastWrong.push(qi);
  }
  return { usual, slowRight, fastWrong };
}

/* ------------------------------------------------------------- history */

export interface HistoryPoint {
  id: string;
  attempt: number;
  pct: number;
  correct: number;
  graded: number;
  when: string;
  practice: boolean;
}

/** A date we can trust: when it was submitted, else when it started. */
export const finishedAt = (a: Attempt) => (a.submitted && !Number.isNaN(Date.parse(a.submitted)) ? a.submitted : a.started);

/** Finished attempts of one quiz, oldest first. */
export function history(quiz: Quiz, attempts: Attempt[]): HistoryPoint[] {
  return attempts
    .filter(a => a.quiz_id === quiz.id && a.status === 'done')
    .map(a => {
      const b = breakdown(quiz, a);
      const graded = b.correct + b.wrong + b.skipped;
      return { id: a.id, attempt: a.attempt, pct: percent(b.correct, graded), correct: b.correct, graded, when: finishedAt(a), practice: a.mode === 'practice' };
    })
    .filter(p => p.graded > 0)
    .sort((a, b) => Date.parse(a.when) - Date.parse(b.when));
}

/* ------------------------------------------------------------ progress */

/** The day on the student's own clock, as YYYY-MM-DD. */
export function localDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** `n` days before `d`, counted on the calendar, so a clock change can't skip or repeat a day. */
const daysBefore = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);

export interface Progress {
  tests: number;
  /** Questions answered in finished tests. */
  answered: number;
  today: number;
  /** Right out of answered and scored. */
  correct: number;
  scored: number;
  seconds: number;
  /** Days in a row up to today, or up to yesterday while today is still open. */
  streak: number;
  practisedToday: boolean;
  /** Different days with a finished test. */
  days: number;
  /** The last 7 days, oldest first. */
  week: { day: string; date: Date; answered: number }[];
  /** Most answered first; unnamed last. `total` counts answered questions only. */
  subjects: GroupScore[];
}

export function progress(quizzes: Quiz[], attempts: Attempt[], now = new Date()): Progress {
  const byId = new Map(quizzes.map(q => [q.id, q]));
  const perDay = new Map<string, number>();
  const groups = new Map<string, GroupScore>();
  const p = { tests: 0, answered: 0, correct: 0, scored: 0, seconds: 0 };
  for (const a of attempts) {
    const quiz = byId.get(a.quiz_id);
    if (a.status !== 'done' || !quiz) continue;
    const answered = a.order.filter(qi => a.answers[qi]?.choice != null).length;
    if (!answered) continue; // opened and handed in empty: not practice
    p.tests++;
    p.answered += answered;
    p.seconds += a.seconds;
    const day = localDay(new Date(finishedAt(a)));
    perDay.set(day, (perDay.get(day) ?? 0) + answered);
    for (const { qi, result } of scored(quiz, a)) {
      if (result === 'skipped') continue;
      p.scored++;
      if (result === 'correct') p.correct++;
      const name = subjectOf(quiz, qi);
      addTo(groups, keyOf(name ?? ''), name, result);
    }
  }
  const practisedToday = perDay.has(localDay(now));
  let streak = 0;
  for (let n = practisedToday ? 0 : 1; perDay.has(localDay(daysBefore(now, n))); n++) streak++;
  return {
    ...p,
    today: perDay.get(localDay(now)) ?? 0,
    streak,
    practisedToday,
    days: perDay.size,
    week: [6, 5, 4, 3, 2, 1, 0].map(n => {
      const date = daysBefore(now, n);
      return { day: localDay(date), date, answered: perDay.get(localDay(date)) ?? 0 };
    }),
    subjects: [...groups.values()].sort((a, b) => +(a.name === null) - +(b.name === null) || b.total - a.total),
  };
}

export const GOALS = [0, 10, 20, 30, 50, 100];
export const DEFAULT_GOAL = 20;
