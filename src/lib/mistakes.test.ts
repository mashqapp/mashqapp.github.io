import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { changeQuiz, db, deleteQuiz, startRetest } from './db';
import { applyImport, buildExport, clearEverything, GROUPS, readExportText, readSnapshot } from './dataFile';
import { addDays, afterAnswer, buildRetest, dueNow, inSubject, isRetest, mistakeBank, nextDue, subjectsIn, type Schedule } from './mistakes';
import type { Attempt, Question, Quiz } from './types';

const q = (n: number, p: Partial<Question> = {}): Question => ({ n, q: `Q${n}?`, options: ['a', 'b', 'c', 'd'], answer: 0, type: 'mcq', ...p });
const quiz = (id: string, questions: Question[], p: Partial<Quiz> = {}): Quiz => ({ id, schema: 1, title: id, questions, created: '', updated: '', ...p });
/** Noon on the student's clock, so the test passes in every time zone. */
const at = (day: string) => new Date(day + 'T12:00:00').toISOString();
const take = (quiz_id: string, day: string, choices: (number | null)[], p: Partial<Attempt> = {}): Attempt => ({
  id: `${quiz_id}-${day}`, quiz_id, attempt: 1, mode: 'test', started: at(day), submitted: at(day), seconds: 60, order: choices.map((_, i) => i), total: choices.length, status: 'done',
  answers: Object.fromEntries(choices.flatMap((choice, i) => (choice === null ? [] : [[i, { choice }]]))), ...p,
});

describe('schedule', () => {
  it('comes back after 1, 3 and 7 days, then leaves', () => {
    let s = afterAnswer(null, false, '2026-12-01');
    expect(s).toEqual({ step: 0, due: '2026-12-02' });
    s = afterAnswer(s, true, '2026-12-02');
    expect(s).toEqual({ step: 1, due: '2026-12-05' });
    s = afterAnswer(s, true, '2026-12-05');
    expect(s).toEqual({ step: 2, due: '2026-12-12' });
    expect(afterAnswer(s, true, '2026-12-12')).toBeNull();
  });
  it('a wrong answer starts again from any step', () => {
    for (const step of [0, 1, 2]) expect(afterAnswer({ step, due: '2026-12-05' }, false, '2026-12-05')).toEqual({ step: 0, due: '2026-12-06' });
  });
  it('a right answer before the due day changes nothing; a late one counts from the day it was given', () => {
    const s: Schedule = { step: 1, due: '2026-12-05' };
    expect(afterAnswer(s, true, '2026-12-04')).toBe(s);
    expect(afterAnswer(s, true, '2026-12-20')).toEqual({ step: 2, due: '2026-12-27' });
    expect(afterAnswer(null, true, '2026-12-04')).toBeNull();
  });
  it('counts days on the calendar, over a year end and a leap day', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 3)).toBe('2028-03-02');
  });
});

describe('mistake bank', () => {
  const z = quiz('z', [q(1), q(2, { answer: 1 }), q(3)], { subject: 'Physics' });

  it('fills itself from tests taken before the bank existed', () => {
    const bank = mistakeBank([z], [take('z', '2026-12-01', [0, 0, 3])]);
    expect(bank.map(m => [m.ref.q, m.choice, m.due])).toEqual([[1, 0, '2026-12-02'], [2, 3, '2026-12-02']]);
    expect(dueNow(bank, new Date('2026-12-01T23:59:00'))).toHaveLength(0);
    expect(dueNow(bank, new Date('2026-12-02T00:01:00'))).toHaveLength(2);
    expect(nextDue(bank, new Date('2026-12-01T09:00:00'))).toEqual({ day: '2026-12-02', count: 2, inDays: 1 });
  });
  it('replays attempts in the order they were finished, whatever order they are stored in', () => {
    const list = [take('z', '2026-12-05', [0, 1, 0]), take('z', '2026-12-01', [1, 1, 0]), take('z', '2026-12-02', [0, 1, 0])];
    expect(mistakeBank([z], list)).toMatchObject([{ ref: { quiz: 'z', q: 0 }, step: 2, due: '2026-12-12', times: 1 }]);
    expect(mistakeBank([z], [...list, take('z', '2026-12-12', [0, 1, 0])])).toEqual([]);
  });
  it('leaves out skipped questions unless asked, unfinished tests, empty tests and questions without a key', () => {
    const skipped = [take('z', '2026-12-01', [0, 1, null])];
    expect(mistakeBank([z], skipped)).toEqual([]);
    expect(mistakeBank([z], skipped, true)).toMatchObject([{ ref: { q: 2 }, choice: null }]);
    expect(mistakeBank([z], [take('z', '2026-12-01', [null, null, null])], true)).toEqual([]);
    expect(mistakeBank([z], [take('z', '2026-12-01', [1, 0, 1], { status: 'active' })])).toEqual([]);
    const noKey = quiz('z', [q(1, { answer: null }), q(2, { extra: { disputed: true } })]);
    expect(mistakeBank([noKey], [take('z', '2026-12-01', [1, 1])])).toEqual([]);
  });
  it('groups by subject, whatever the spelling, with unnamed last', () => {
    const mixed = quiz('m', [q(1, { section: 'physics ' }), q(2, { section: 'Maths' }), q(3)]);
    const bank = mistakeBank([z, mixed], [take('z', '2026-12-01', [1, 1, 0]), take('m', '2026-12-01', [1, 1, 1])]);
    expect(subjectsIn(bank).map(s => [s.name, s.count])).toEqual([['Physics', 2], ['Maths', 1], [null, 1]]);
    expect(inSubject(bank, 'physics')).toHaveLength(2);
    expect(inSubject(bank, null)).toHaveLength(4);
  });
});

describe('retests', () => {
  beforeEach(async () => {
    await db.quizzes.clear();
    await db.attempts.clear();
  });
  const phys = quiz('p', [q(1, { q: 'Force?' }), q(2, { q: 'Work?' })], { subject: 'Physics' });
  const chem = quiz('c', [q(1, { q: 'Atom?', extra: { board: 'B' } })], { subject: 'Chemistry' });
  const wrongs = [take('p', '2026-12-01', [1, 1]), take('c', '2026-12-01', [2])];
  const bankNow = async () => mistakeBank(await db.quizzes.toArray(), await db.attempts.toArray());
  async function start() {
    await db.quizzes.bulkAdd([phys, chem]);
    await db.attempts.bulkAdd(wrongs);
    const id = await startRetest(await bankNow(), 'Review', 'practice');
    const attempt = (await db.attempts.get(id))!;
    return { attempt, copy: (await db.quizzes.get(attempt.quiz_id))! };
  }
  const finish = (a: Attempt, day: string, choice: number) =>
    db.attempts.put({ ...a, status: 'done', submitted: at(day), answers: Object.fromEntries(a.order.map(i => [i, { choice }])) });

  it('keeps each subject together and numbers the questions again', () => {
    const r = buildRetest(mistakeBank([phys, chem], wrongs), 'x', 'Review', 'now');
    expect(isRetest(r)).toBe(true);
    expect(r.questions.map(x => x.n)).toEqual([1, 2, 3]);
    expect(r.questions.map(x => x.section)).toEqual(['Physics', 'Physics', 'Chemistry']);
    const one = buildRetest(mistakeBank([phys], wrongs), 'x', 'Review', 'now');
    expect(one.subject).toBe('Physics');
    expect(one.questions[0].section).toBeUndefined();
  });
  it('answers count for the originals, and a copy is never a mistake of its own', async () => {
    const { attempt } = await start();
    await finish(attempt, '2026-12-02', 0);
    expect((await bankNow()).map(m => [m.ref.quiz, m.step, m.due]).sort()).toEqual([['c', 1, '2026-12-05'], ['p', 1, '2026-12-05'], ['p', 1, '2026-12-05']]);
    await finish(attempt, '2026-12-02', 3);
    const again = await bankNow();
    expect(again).toHaveLength(3);
    expect(again.every(m => m.times === 2 && m.due === '2026-12-03' && !m.ref.quiz.startsWith('retest-'))).toBe(true);
  });
  it('a key changed in the original reaches the copy, its score and the bank', async () => {
    const { attempt, copy } = await start();
    await finish(attempt, '2026-12-02', 1);
    await changeQuiz('p', z => ({ ...z, questions: z.questions.map((x, i) => (i === 0 ? { ...x, answer: 1 } : x)) }));
    const i = copy.questions.findIndex(x => x.q === 'Force?');
    const now = (await db.quizzes.get(copy.id))!.questions[i];
    expect(now).toMatchObject({ answer: 1, n: i + 1, section: 'Physics', extra: { mashq_from: { quiz: 'p', q: 0 } } });
    expect(await db.attempts.get(attempt.id)).toMatchObject({ score: 1, graded: 3 });
    expect((await bankNow()).map(m => m.question.q).sort()).toEqual(['Atom?', 'Work?']);
  });
  it('a key changed on a retest’s results reaches the original and its attempts, and nothing else of it changes', async () => {
    const { attempt, copy } = await start();
    await finish(attempt, '2026-12-02', 2);
    const i = copy.questions.findIndex(x => x.q === 'Atom?');
    await changeQuiz(copy.id, z => ({ ...z, questions: z.questions.map((x, k) => (k === i ? { ...x, answer: 2, extra: { ...x.extra, key_was: 0 } } : x)) }));
    const original = (await db.quizzes.get('c'))!;
    expect(original.questions).toEqual([q(1, { q: 'Atom?', answer: 2, extra: { board: 'B', key_was: 0 } })]);
    expect(await db.attempts.get('c-2026-12-01')).toMatchObject({ score: 1, graded: 1 });
    expect((await db.quizzes.get('p'))!).toEqual(phys);
    expect((await bankNow()).map(m => m.ref.quiz)).toEqual(['p', 'p']);
  });
  it('deleting a quiz takes its mistakes with it, even ones already retested', async () => {
    const { attempt } = await start();
    await finish(attempt, '2026-12-02', 3);
    await deleteQuiz('p');
    expect((await bankNow()).map(m => m.ref.quiz)).toEqual(['c']);
    // The retest still holds a Chemistry question; once that quiz goes too, nothing hidden stays behind.
    expect(await db.quizzes.count()).toBe(2);
    await deleteQuiz('c');
    expect([await db.quizzes.count(), await db.attempts.count()]).toEqual([0, 0]);
  });
  it('a backup brings back exactly the same bank, retests included', async () => {
    const { attempt } = await start();
    await finish(attempt, '2026-12-02', 0);
    const before = await bankNow();
    const file = readExportText(JSON.stringify(buildExport(await readSnapshot(), GROUPS, at('2026-12-02'), 'test')));
    await clearEverything();
    expect(await bankNow()).toEqual([]);
    if (file.kind !== 'ok') throw new Error(file.kind);
    await applyImport(file, { quizzes: 'merge', records: 'merge' }, 'test');
    const sorted = (b: typeof before) => [...b].sort((x, y) => (x.ref.quiz + x.ref.q).localeCompare(y.ref.quiz + y.ref.q));
    expect(sorted(await bankNow())).toEqual(sorted(before));
  });
  it('stays quick with a long history', () => {
    const big = Array.from({ length: 200 }, (_, k) => quiz('b' + k, Array.from({ length: 100 }, (_, i) => q(i + 1)), { subject: 'S' + (k % 5) }));
    const all = big.flatMap(z => ['2026-11-01', '2026-11-09'].map(d => take(z.id, d, z.questions.map((_, i) => i % 3))));
    const t0 = performance.now();
    expect(mistakeBank(big, all).length).toBeGreaterThan(10_000);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
  it('a pasted quiz can’t pose as a copy', () => {
    const fake = quiz('q1', [q(1, { extra: { mashq_from: { quiz: 'p', q: 0 } } })]);
    expect(mistakeBank([phys, fake], [take('q1', '2026-12-01', [1])]).map(m => m.ref.quiz)).toEqual(['q1']);
  });
});
