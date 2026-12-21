// Changing a saved quiz: attempts must keep their answers, their marking and a true score.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { applyCorrections, mergeQuestions } from './corrections';
import { changeQuiz, db } from './db';
import { EXAMS } from './exams';
import { breakdown, markedScore, markingOf, moveAnswers, optionMap } from './grade';
import { parseQuestions } from './parse';
import { quizFromPaste } from './pending';
import type { Attempt, Question, Quiz } from './types';

const q = (n: number, text: string, opts: string[], ans: string) => `Q${n}. ${text}\n${opts.map((o, i) => `${'ABCDEF'[i]}) ${o}`).join('\n')}\nAnswer: ${ans}`;
const make = (text: string): Quiz => ({ ...parseQuestions(text).quiz, id: 'x', created: '', updated: '' });
const base = () =>
  make([q(1, 'What is 2+2?', ['3', '4', '5', '6'], 'A'), q(2, 'Capital of Pakistan?', ['Lahore', 'Karachi', 'Islamabad', 'Quetta'], 'C'), q(3, 'Unit of force?', ['Joule', 'Newton', 'Watt', 'Pascal'], 'B')].join('\n\n'));
const attempt = (p: Partial<Attempt>): Attempt => ({
  id: 'a', quiz_id: 'x', attempt: 1, mode: 'test', started: '', seconds: 9, order: [0, 1, 2], total: 3, status: 'done', answers: {}, ...p,
});

beforeEach(async () => {
  await db.quizzes.clear();
  await db.attempts.clear();
});

describe('marking stays with the attempt', () => {
  it('an attempt from before marking existed is 1 mark each, whatever the quiz says now', () => {
    expect(markingOf(attempt({}))).toEqual({ correct: 1, wrong: 0 });
    expect(markingOf(attempt({ marking: { correct: 4, wrong: 1 } }))).toEqual({ correct: 4, wrong: 1 });
  });
  it('changing the quiz marking leaves saved attempts alone', async () => {
    await db.quizzes.add(base());
    const old = attempt({ score: 1, graded: 3, answers: { 0: { choice: 0 } } });
    await db.attempts.add(old);
    await changeQuiz('x', z => ({ ...z, marking: { correct: 4, wrong: 1 } }));
    expect(await db.attempts.get('a')).toEqual(old);
    expect((await db.quizzes.get('x'))!.marking).toEqual({ correct: 4, wrong: 1 });
  });
  it('a mock paper takes its exam’s marking on import; the paste’s own marking wins; no exam marking = default', () => {
    const parsed = parseQuestions(q(1, 'A?', ['a', 'b', 'c', 'd'], 'A')).quiz;
    const ecat = EXAMS.find(e => e.id === 'ecat')!.streams[0].marks!;
    expect(ecat).toEqual({ correct: 4, wrong: 0 });
    expect(quizFromPaste(parsed, { exam: 'ecat', marking: ecat }, 'i', 'T', 'now')).toMatchObject({ id: 'i', title: 'T', exam: 'ecat', marking: { correct: 4, wrong: 0 } });
    expect(quizFromPaste({ ...parsed, marking: { correct: 2, wrong: 1 } }, { marking: ecat }, 'i', 'T', 'now').marking).toEqual({ correct: 2, wrong: 1 });
    expect(quizFromPaste(parsed, { exam: 'nust-net' }, 'i', 'T', 'now')).not.toHaveProperty('marking');
  });
});

describe('corrections and replaced questions re-score finished attempts', () => {
  const answers = { 0: { choice: 1 }, 1: { choice: 2 }, 2: { choice: 0 } };

  it('an AI correction changes the score; the unfinished attempt is untouched', async () => {
    await db.quizzes.add(base());
    await db.attempts.bulkAdd([attempt({ answers, score: 1, graded: 3 }), attempt({ id: 'b', status: 'active', answers })]);
    await changeQuiz('x', z => {
      const r = applyCorrections(z, q(1, 'What is 2+2?', ['3', '4', '5', '6'], 'B'));
      return r.kind === 'updated' ? r.quiz : z;
    });
    expect(await db.attempts.get('a')).toMatchObject({ score: 2, graded: 3 });
    expect(await db.attempts.get('b')).toEqual(attempt({ id: 'b', status: 'active', answers }));
  });

  it('a resent question with a new key re-scores; added questions never enter an old or unfinished attempt', async () => {
    await db.quizzes.add(base());
    await db.attempts.bulkAdd([attempt({ answers, score: 1, graded: 3 }), attempt({ id: 'b', status: 'active', answers })]);
    const paste = [q(3, 'Unit of force?', ['Joule', 'Newton', 'Watt', 'Pascal'], 'A'), q(4, 'New one?', ['a', 'b', 'c', 'd'], 'A')].join('\n\n');
    const next = (await changeQuiz('x', z => mergeQuestions(z, parseQuestions(paste).quiz.questions).quiz))!;
    expect(next.questions).toHaveLength(4);
    expect(await db.attempts.get('a')).toMatchObject({ score: 2, graded: 3, total: 3, order: [0, 1, 2] });
    expect(await db.attempts.get('b')).toMatchObject({ status: 'active', answers, order: [0, 1, 2] });
  });

  it('when a correction reorders the options, answers follow the option the student picked', async () => {
    await db.quizzes.add(base());
    await db.attempts.bulkAdd([attempt({ answers, score: 1, graded: 3 }), attempt({ id: 'b', status: 'active', answers })]);
    await changeQuiz('x', z => {
      const r = applyCorrections(z, q(2, 'Capital of Pakistan?', ['Islamabad', 'Lahore', 'Karachi', 'Quetta'], 'A'));
      return r.kind === 'updated' ? r.quiz : z;
    });
    expect(await db.attempts.get('a')).toMatchObject({ score: 1, answers: { 1: { choice: 0, correct: true } } });
    expect((await db.attempts.get('b'))!.answers[1]).toEqual({ choice: 0 });
  });

  it('a deleted quiz is not brought back', async () => {
    expect(await changeQuiz('gone', z => z)).toBeUndefined();
    expect(await db.quizzes.count()).toBe(0);
  });
});

describe('optionMap', () => {
  const o = (options: string[], answer: number | null) => ({ n: 1, q: 'x', options, answer, type: 'mcq' }) as Question;
  it('a typo fixed in place keeps the choice', () => {
    expect(optionMap(o(['Lahor', 'Islamabd'], 1), o(['Lahore', 'Islamabad'], 1))).toEqual([0, 1]);
  });
  it('an option replaced by the right answer is not credited to whoever picked the old text', () => {
    const old: Quiz = { ...base(), questions: [o(['3', '5', '6', '7'], 0)] };
    const next: Quiz = { ...old, questions: [o(['3', '5', '6', '4'], 3)] };
    const moved = moveAnswers(old, next, attempt({ order: [0], answers: { 0: { choice: 3, at_sec: 5 } } }));
    expect(moved.answers[0]).toEqual({ choice: null, at_sec: 5, removed_option: '7' });
    expect(breakdown(next, moved)).toMatchObject({ correct: 0, wrong: 0, skipped: 1 });
  });
  it('repeated options stay where they are', () => {
    expect(optionMap(o(['1', '1', '2'], 0), o(['1', '1', '2'], 0))).toEqual([0, 1, 2]);
  });
});

describe('matching is careful', () => {
  it('a fresh set whose Q1 merely starts like the saved Q1 is added, not swapped in', () => {
    const saved = make(q(1, 'Which of the following is a vector?', ['Force', 'Mass', 'Time', 'Speed'], 'A'));
    const r = mergeQuestions(saved, parseQuestions(q(1, 'Which of the following is a scalar?', ['Mass', 'Force', 'Weight', 'Torque'], 'A')).quiz.questions);
    expect(r).toMatchObject({ added: 1, replaced: [] });
    expect(r.quiz.questions[0].q).toContain('vector');
  });
  it('signs count: 2+3 and 2-3 are different questions', () => {
    const saved = make(q(1, 'Value of 2+3?', ['5', '1', '6', '0'], 'A'));
    expect(mergeQuestions(saved, parseQuestions(q(1, 'Value of 2-3?', ['-1', '1', '5', '0'], 'A')).quiz.questions).added).toBe(1);
  });
  it('a resend without an answer keeps the known key, on the right option', () => {
    const r = mergeQuestions(base(), [{ n: 2, q: 'Capital of Pakistan?', options: ['Islamabad', 'Lahore', 'Karachi', 'Quetta'], answer: null, type: 'mcq' }]);
    expect(r.quiz.questions[1]).toMatchObject({ answer: 0, options: ['Islamabad', 'Lahore', 'Karachi', 'Quetta'] });
  });
  it('after a set restarting at Q1 was added, a correction goes to the question the prompt numbered', () => {
    const two = mergeQuestions(base(), parseQuestions(q(1, 'Largest planet?', ['Mars', 'Jupiter', 'Venus', 'Earth'], 'A')).quiz.questions).quiz;
    const r = applyCorrections(two, q(4, 'Largest planet?', ['Mars', 'Jupiter', 'Venus', 'Earth'], 'B'));
    expect(r.kind === 'updated' && r.numbers).toEqual([4]);
  });
  it('a correction settles a dispute; an AI that repeats an unchanged question corrects nothing', () => {
    const z = base();
    z.questions[0].extra = { disputed: true, key_was: 0 };
    const same = q(1, 'What is 2+2?', ['3', '4', '5', '6'], 'A');
    const r = applyCorrections(z, same);
    expect(r.kind === 'updated' && r.quiz.questions[0].extra).toEqual({ corrected_from: 0 });
    expect(applyCorrections(base(), same).kind).toBe('all-correct');
  });
});

it('+4/−1: 1 right, 1 wrong, 1 skipped is 3 of 12', () => {
  const b = breakdown(base(), attempt({ answers: { 0: { choice: 0 }, 1: { choice: 0 } } }));
  expect(markedScore(b, { correct: 4, wrong: 1 })).toEqual({ score: 3, max: 12 });
});
