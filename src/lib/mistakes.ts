// The mistake bank and spaced review. Nothing here is stored: the bank is replayed from the saved attempts every time.
// So past mistakes are in it from the first day, a corrected answer key corrects it, and a deleted quiz leaves it.
//
// A retest is an ordinary quiz holding COPIES of questions from other quizzes, so the test and results screens need
// nothing special. Each copy remembers its original (LINK); answers to a copy count for the original.
import { gradeable } from './grade';
import { finishedAt, keyOf, localDay, subjectOf } from './stats';
import type { Attempt, Marking, Question, Quiz } from './types';

/* ------------------------------------------------------------ schedule */

/** Days until a mistake comes back: after the mistake itself, then after each right answer. */
export const INTERVALS = [1, 3, 7];

export interface Schedule {
  /** Which interval it is waiting out: 0, 1 or 2. */
  step: number;
  /** The day it comes back, YYYY-MM-DD on the student's own calendar. */
  due: string;
}

/** `n` days after a YYYY-MM-DD day, counted on the calendar. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y, m - 1, d + n));
}

/**
 * The schedule after an answer on `day`. null = not in the bank.
 * Wrong: back to the start. Right on or after the due day: the next interval, and out of the bank after the last one.
 * Right before the due day changes nothing: remembering for an hour is not remembering for three days.
 */
export function afterAnswer(now: Schedule | null, right: boolean, day: string): Schedule | null {
  if (!right) return { step: 0, due: addDays(day, INTERVALS[0]) };
  if (!now || day < now.due) return now;
  const step = now.step + 1;
  return step < INTERVALS.length ? { step, due: addDays(day, INTERVALS[step]) } : null;
}

/* ------------------------------------------------------------- retests */

const RETEST = 'retest-';
const LINK = 'mashq_from';

export const isRetest = (quiz: Pick<Quiz, 'id'>) => quiz.id.startsWith(RETEST);
export const RETEST_PREFIX = RETEST;

export interface Ref {
  quiz: string;
  /** Position in that quiz's questions. */
  q: number;
}
const refKey = (r: Ref) => `${r.q}@${r.quiz}`;

/** The original a retest's question was copied from. */
function linkOf(q: Question | undefined): Ref | null {
  const v = q?.extra?.[LINK] as Partial<Ref> | undefined;
  return v && typeof v.quiz === 'string' && Number.isInteger(v.q) ? { quiz: v.quiz, q: v.q! } : null;
}

/** Where an answer counts: the question itself, or the original when it is a retest's copy. */
const originOf = (quiz: Quiz, qi: number): Ref | null => (isRetest(quiz) ? linkOf(quiz.questions[qi]) : { quiz: quiz.id, q: qi });

/** The quizzes a retest's questions came from. */
export const sourcesOf = (retest: Quiz) => [...new Set(retest.questions.flatMap(q => linkOf(q)?.quiz ?? []))];

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A quiz of copies, in random order but with each subject kept together, like an exam paper. */
export function buildRetest(picked: Mistake[], id: string, title: string, now: string): Quiz {
  const subjects = [...new Map(picked.map(m => [keyOf(m.subject ?? ''), m.subject])).entries()];
  const rank = new Map(subjects.map(([key], i) => [key, i]));
  const mixed = subjects.length > 1;
  const ordered = shuffle(picked).sort((a, b) => rank.get(keyOf(a.subject ?? ''))! - rank.get(keyOf(b.subject ?? ''))!);
  return {
    id: RETEST + id,
    schema: 1,
    title,
    ...(!mixed && subjects[0]?.[1] ? { subject: subjects[0][1] } : {}),
    questions: ordered.map((m, i) => {
      const { section: _, orig_n: __, ...q } = m.question;
      return { ...q, n: i + 1, ...(mixed && m.subject ? { section: m.subject } : {}), extra: { ...q.extra, [LINK]: m.ref } };
    }),
    created: now,
    updated: now,
  };
}

export function retestAttempt(quiz: Quiz, id: string, mode: Attempt['mode'], marking: Marking, now: string, paper = false): Attempt {
  const total = quiz.questions.length;
  return { id, quiz_id: quiz.id, attempt: 1, mode, started: now, seconds: 0, order: [...Array(total).keys()], answers: {}, flags: [], marking, total, status: 'active', ...(paper ? { paper } : {}) };
}

/**
 * After `next`'s questions changed (a new answer key, a correction), the other quizzes that hold the same questions:
 * the original of a retest's copy, and every copy of an original. Returns only the ones that change.
 */
export function syncCopies(old: Quiz, next: Quiz, others: Quiz[]): Quiz[] {
  const changed = new Map<string, Question>();
  old.questions.forEach((q, i) => {
    const now = next.questions[i];
    const from = now && now !== q ? originOf(next, i) : null;
    if (from) changed.set(refKey(from), now);
  });
  if (!changed.size) return [];
  return others.flatMap(quiz => {
    if (quiz.id === next.id) return [];
    let touched = false;
    const questions = quiz.questions.map((mine, i) => {
      const from = originOf(quiz, i);
      const src = from && changed.get(refKey(from));
      if (!src) return mine;
      touched = true;
      const { section: _, orig_n: __, extra: srcExtra, ...content } = src;
      const { [LINK]: ___, ...rest } = srcExtra ?? {};
      const extra = { ...rest, ...(isRetest(quiz) ? { [LINK]: from } : {}) };
      return {
        ...content,
        n: mine.n,
        ...(mine.orig_n !== undefined ? { orig_n: mine.orig_n } : {}),
        ...(mine.section !== undefined ? { section: mine.section } : {}),
        ...(Object.keys(extra).length ? { extra } : {}),
      };
    });
    return touched ? [{ ...quiz, questions }] : [];
  });
}

/* ---------------------------------------------------------------- bank */

export interface Mistake extends Schedule {
  ref: Ref;
  question: Question;
  quizTitle: string;
  subject: string | null;
  topic: string | null;
  /** How many times it was answered wrong (or skipped, when those count). */
  times: number;
  /** The option picked the last time it was wrong; null = skipped. */
  choice: number | null;
}

/** Every question still to be learned, soonest due first, then the ones missed most. */
export function mistakeBank(quizzes: Quiz[], attempts: Attempt[], countSkipped = false): Mistake[] {
  const byId = new Map(quizzes.map(q => [q.id, q]));
  const bank = new Map<string, Mistake>();
  const done = attempts
    .filter(a => a.status === 'done' && byId.has(a.quiz_id))
    .map(a => ({ a, at: Date.parse(finishedAt(a)) }))
    .sort((x, y) => x.at - y.at);
  for (const { a, at } of done) {
    const taken = byId.get(a.quiz_id)!;
    // Handed in without a single answer: opened by accident, not a test full of mistakes.
    if (!a.order.some(qi => a.answers[qi]?.choice != null)) continue;
    const day = localDay(new Date(at));
    for (const qi of a.order) {
      const ref = originOf(taken, qi);
      const quiz = ref && byId.get(ref.quiz);
      const question = quiz?.questions[ref!.q];
      if (!ref || !quiz || !question || !gradeable(question)) continue;
      const choice = a.answers[qi]?.choice ?? null;
      if (choice === null && !countSkipped) continue;
      const right = choice === question.answer;
      const key = refKey(ref);
      const before = bank.get(key);
      const after = afterAnswer(before ?? null, right, day);
      if (!after) bank.delete(key);
      else if (right) bank.set(key, { ...before!, step: after.step, due: after.due });
      else
        bank.set(key, {
          ref,
          question,
          quizTitle: quiz.title,
          subject: subjectOf(quiz, ref.q),
          topic: question.topic?.trim() || null,
          times: (before?.times ?? 0) + 1,
          choice,
          step: after.step,
          due: after.due,
        });
    }
  }
  return [...bank.values()].sort((a, b) => a.due.localeCompare(b.due) || b.times - a.times);
}

export const dueNow = (bank: Mistake[], now = new Date()) => bank.filter(m => m.due <= localDay(now));

/** Calendar days from today until `day`; 0 or less = due. */
export function daysUntil(day: string, now = new Date()): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
}

/** The next day something comes back, and how many, when nothing is due yet. */
export function nextDue(bank: Mistake[], now = new Date()): { day: string; count: number; inDays: number } | null {
  const later = bank.filter(m => m.due > localDay(now));
  if (!later.length) return null;
  const day = later[0].due;
  return { day, count: later.filter(m => m.due === day).length, inDays: daysUntil(day, now) };
}

export interface MistakeGroup {
  key: string;
  name: string | null;
  count: number;
}

function groupBy(bank: Mistake[], name: (m: Mistake) => string | null): MistakeGroup[] {
  const groups = new Map<string, MistakeGroup>();
  for (const m of bank) {
    const key = keyOf(name(m) ?? '');
    const g = groups.get(key);
    if (g) g.count++;
    else groups.set(key, { key, name: name(m), count: 1 });
  }
  return [...groups.values()].sort((a, b) => +(a.name === null) - +(b.name === null) || b.count - a.count);
}
export const subjectsIn = (bank: Mistake[]) => groupBy(bank, m => m.subject);
export const topicsIn = (bank: Mistake[]) => groupBy(bank, m => m.topic);
export const inSubject = (bank: Mistake[], key: string | null) => (key === null ? bank : bank.filter(m => keyOf(m.subject ?? '') === key));

/** Saved under `mistakes` in kv. */
export interface MistakePrefs {
  /** Skipped questions count as mistakes too. */
  skipped: boolean;
  mode: Attempt['mode'];
}
export function readMistakePrefs(v: unknown): MistakePrefs {
  const p = (typeof v === 'object' && v !== null ? v : {}) as Partial<MistakePrefs>;
  return { skipped: p.skipped === true, mode: p.mode === 'test' ? 'test' : 'practice' };
}

/** The most a single review holds, so a long absence never turns into a wall of questions. */
export const REVIEW_SIZE = 20;
