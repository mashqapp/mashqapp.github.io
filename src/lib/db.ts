// Local storage. RULE (docs/DATA.md): updates never lose user data.
// - Never delete or recreate the database. Never remove an old version() declaration.
// - Each schema change = a new this.version(N).stores(...).upgrade(tx => ...) that converts in place.
// - Records keep unknown fields (`extra`), so newer data survives an older tab.
import Dexie, { type Table } from 'dexie';
import { DEFAULT_MARKING, moveAnswers, regradeAll } from './grade';
import { buildRetest, isRetest, type Mistake, RETEST_PREFIX, retestAttempt, sourcesOf, syncCopies } from './mistakes';
import type { Attempt, Quiz } from './types';

export interface KV {
  key: string;
  value: unknown;
}

class MashqDB extends Dexie {
  quizzes!: Table<Quiz, string>;
  attempts!: Table<Attempt, string>;
  kv!: Table<KV, string>;

  constructor() {
    super('mashq');
    // v1 (2026-12-14)
    this.version(1).stores({
      quizzes: 'id, updated, title',
      attempts: 'id, quiz_id, status, started, [quiz_id+status]',
      kv: 'key',
    });
    // Add future versions below; keep every older one.
  }
}

export const db = new MashqDB();

/** Ask the browser not to evict our data when storage is low. Safe to call repeatedly. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/** Stable id from the content, so the same paste twice is recognised. */
export function contentId(title: string, questions: { q: string; options: string[] }[]): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const s = title + '\u0000' + questions.map(q => q.q + '\u0001' + q.options.join('\u0002')).join('\u0003');
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ c, 2246822519) >>> 0;
  }
  return 'q' + h1.toString(36) + h2.toString(36);
}

export function newId(): string {
  return crypto.randomUUID?.() ?? 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key);
  return row === undefined ? fallback : (row.value as T);
}

export async function setSetting(key: string, value: unknown) {
  await db.kv.put({ key, value });
}

export async function nextAttemptNumber(quizId: string): Promise<number> {
  const all = await db.attempts.where('quiz_id').equals(quizId).toArray();
  return all.reduce((m, a) => Math.max(m, a.attempt), 0) + 1;
}

/**
 * The one way to change a saved quiz. Works on the stored copy (another tab may have changed it), and when the
 * questions changed, moves saved answers to the right options and re-scores finished attempts, all or nothing.
 * Retests hold copies of questions: a change to the original reaches its copies, and the other way round.
 * `fn` must not wait for anything. Returns undefined when the quiz is no longer here.
 */
export async function changeQuiz(id: string, fn: (quiz: Quiz) => Quiz): Promise<Quiz | undefined> {
  return db.transaction('rw', db.quizzes, db.attempts, async () => {
    const old = await db.quizzes.get(id);
    if (!old) return undefined;
    const next: Quiz = { ...fn(old), id, updated: new Date().toISOString() };
    await db.quizzes.put(next);
    if (next.questions !== old.questions) {
      await followQuestions(old, next);
      const retests = await db.quizzes.where('id').startsWith(RETEST_PREFIX).toArray();
      const others = isRetest(next) ? [...retests, ...(await db.quizzes.filter(q => !isRetest(q)).toArray())] : retests;
      const before = new Map(others.map(q => [q.id, q]));
      for (const other of syncCopies(old, next, others)) {
        const changed = { ...other, updated: next.updated };
        await db.quizzes.put(changed);
        await followQuestions(before.get(other.id)!, changed);
      }
    }
    return next;
  });
}

/** Saved attempts follow their quiz's questions: answers move to the right options, finished ones are scored again. */
async function followQuestions(old: Quiz, next: Quiz) {
  const moved = (await db.attempts.where('quiz_id').equals(next.id).toArray()).map(a => moveAnswers(old, next, a));
  await db.attempts.bulkPut([...moved.filter(a => a.status !== 'done'), ...regradeAll(next, moved)]);
}

/** Save a retest and open its attempt, together. Returns the attempt's id. */
export async function startRetest(picked: Mistake[], title: string, mode: Attempt['mode'], paper = false): Promise<string> {
  const now = new Date().toISOString();
  const quiz = buildRetest(picked, newId(), title, now);
  const attempt = retestAttempt(quiz, newId(), mode, DEFAULT_MARKING, now, paper);
  await db.transaction('rw', db.quizzes, db.attempts, async () => {
    await db.quizzes.add(quiz);
    await db.attempts.add(attempt);
  });
  return attempt.id;
}

/** Delete a quiz and its attempts. Only called from an explicit user action. */
export async function deleteQuiz(id: string) {
  await db.transaction('rw', db.quizzes, db.attempts, async () => {
    await db.quizzes.delete(id);
    await db.attempts.where('quiz_id').equals(id).delete();
    // Retests made only from quizzes that are gone go too: they are hidden, so nobody could ever delete them.
    const left = new Set(await db.quizzes.toCollection().primaryKeys());
    const orphans = (await db.quizzes.where('id').startsWith(RETEST_PREFIX).toArray()).filter(r => !sourcesOf(r).some(s => left.has(s)));
    for (const r of orphans) {
      await db.quizzes.delete(r.id);
      await db.attempts.where('quiz_id').equals(r.id).delete();
    }
  });
}
