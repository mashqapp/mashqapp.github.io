import { describe, expect, it } from 'vitest';
import { answerTimes, bySubject, byTopic, history, pace, progress, timeOnAnswer, weakest } from './stats';
import type { Attempt, Question, Quiz } from './types';

const q = (p: Partial<Question> = {}): Question => ({ n: 1, q: 'x', options: ['a', 'b'], answer: 0, type: 'mcq', ...p });
const quiz = (questions: Question[], p: Partial<Quiz> = {}): Quiz => ({ id: 'z', schema: 1, title: 'Z', questions, created: '', updated: '', ...p });
/** choices: 0 = right, 1 = wrong, null = skipped */
const att = (choices: (number | null)[], p: Partial<Attempt> = {}, at?: number[]): Attempt => ({
  id: 'a', quiz_id: 'z', attempt: 1, mode: 'test', started: '2026-12-20T10:00:00', seconds: 60, status: 'done', total: choices.length,
  order: choices.map((_, i) => i),
  answers: Object.fromEntries(choices.map((choice, i) => [i, { choice, ...(at ? { at_sec: at[i] } : {}) }])),
  ...p,
});
const many = (n: number, p: Partial<Question>) => Array.from({ length: n }, () => q(p));

describe('scores by subject and topic', () => {
  it('counts right, wrong and skipped, and leaves unscored questions out', () => {
    const z = quiz([q({ section: 'Maths' }), q({ section: ' maths' }), q({ section: 'English' }), q({ section: 'English', answer: null }), q({ section: 'English', extra: { disputed: true } }), q()]);
    expect(bySubject(z, att([0, 1, null, 0, 0, 0]))).toEqual([
      { name: 'Maths', correct: 1, wrong: 1, skipped: 0, total: 2 },
      { name: 'English', correct: 0, wrong: 0, skipped: 1, total: 1 },
      { name: null, correct: 1, wrong: 0, skipped: 0, total: 1 },
    ]);
  });
  it('uses the quiz subject when questions have no section, and keeps paper order when shuffled', () => {
    expect(bySubject(quiz([q()], { subject: 'Physics' }), att([0]))[0].name).toBe('Physics');
    const z = quiz([q({ section: 'A' }), q({ section: 'B' })]);
    expect(bySubject(z, att([0, 0], { order: [1, 0] })).map(g => g.name)).toEqual(['A', 'B']);
  });
  it('puts the lowest topic first and keeps equal names in two subjects apart', () => {
    const z = quiz([q({ section: 'A', topic: 'Basics' }), q({ section: 'B', topic: 'Basics' }), q({ section: 'B', topic: 'Waves' })]);
    expect(byTopic(z, att([0, 1, 0])).map(g => [g.name, g.correct])).toEqual([['Basics', 0], ['Basics', 1], ['Waves', 1]]);
  });
  it('never calls a topic weak on a very small sample, or when it went well', () => {
    const z = quiz([...many(2, { topic: 'Tiny' }), ...many(5, { topic: 'Low' }), ...many(5, { topic: 'Good' })]);
    const a = att([1, 1, 0, 0, 1, 1, null, 0, 0, 0, 0, 1]);
    expect(weakest(byTopic(z, a))?.name).toBe('Low');
    expect(weakest(byTopic(quiz(many(4, { topic: 'Tiny' })), att([1, 1, 1, 1])))).toBeNull();
  });
});

describe('time per question', () => {
  it('is the gap since the last answer, and adds up when an answer changes', () => {
    const a = att([0, 1], {}, [10, 25]);
    expect(timeOnAnswer(a, 2, 40)).toBe(15);
    a.answers[0].time_sec = 10;
    expect(timeOnAnswer(a, 0, 30)).toBe(15);
    expect(timeOnAnswer(att([]), 0, 7)).toBe(7);
  });
  it('is worked out for attempts saved before times were', () => {
    expect([...answerTimes(att([0, 0, null, 0], {}, [30, 10, 50, 60]))]).toEqual([[1, 10], [0, 20], [3, 30]]);
    expect(answerTimes(att([0, 0])).size).toBe(0);
  });
  it('finds slow but right and fast but wrong against the usual time', () => {
    const z = quiz(many(7, {}));
    // times 20, 20, 20, 60 (right), 5 (wrong), 5 (right), 60 (wrong)
    const p = pace(z, att([0, 0, 0, 0, 1, 0, 1], {}, [20, 40, 60, 120, 125, 130, 190]))!;
    expect(p).toEqual({ usual: 20, slowRight: [3], fastWrong: [4] });
  });
  it('says nothing with few answers or when they were only tapped through', () => {
    expect(pace(quiz(many(4, {})), att([0, 0, 0, 0], {}, [20, 40, 60, 80]))).toBeNull();
    expect(pace(quiz(many(6, {})), att([0, 0, 0, 0, 0, 1], {}, [1, 2, 3, 4, 5, 6]))).toBeNull();
  });
});

describe('history', () => {
  it('scores finished attempts from the current key, oldest first', () => {
    const z = quiz([q(), q()]);
    const list = [att([0, 0], { id: 'new', attempt: 2, submitted: '2026-12-21T10:00:00', score: 0, graded: 2 }), att([0, 1], { id: 'old' }), att([0, 0], { id: 'open', status: 'active' }), att([0, 0], { id: 'other', quiz_id: 'y' })];
    expect(history(z, list).map(h => [h.id, h.pct])).toEqual([['old', 50], ['new', 100]]);
  });
});

describe('progress', () => {
  const z = quiz([q({ section: 'Maths' }), q({ section: 'English' })]);
  const on = (day: string, p: Partial<Attempt> = {}) => att([0, 1], { id: day, started: day + 'T20:00:00', submitted: day + 'T23:59:00', ...p });
  const now = new Date(2026, 11, 24, 9);

  it('counts a streak in local days, still open until today ends', () => {
    const p = progress([z], [on('2026-12-23'), on('2026-12-22'), on('2026-12-20')], now);
    expect([p.streak, p.practisedToday, p.days, p.today]).toEqual([2, false, 3, 0]);
    expect(progress([z], [on('2026-12-24', { submitted: '2026-12-24T00:01:00' }), on('2026-12-23')], now).streak).toBe(2);
    expect(progress([z], [on('2026-12-22')], now).streak).toBe(0);
  });
  it('crosses months and years', () => {
    expect(progress([z], [on('2027-01-01'), on('2026-12-31'), on('2026-12-30')], new Date(2027, 0, 1, 23)).streak).toBe(3);
  });
  it('adds up answers, time and accuracy by subject; empty, unfinished and orphan attempts are left out', () => {
    const p = progress([z], [on('2026-12-24'), on('2026-12-24', { id: 'b', answers: { 0: { choice: 0 } } }), on('2026-12-24', { answers: {} }), on('2026-12-24', { status: 'active' }), on('2026-12-24', { quiz_id: 'gone' })], now);
    expect([p.tests, p.answered, p.today, p.correct, p.scored, p.seconds]).toEqual([2, 3, 3, 2, 3, 120]);
    expect(p.subjects.map(s => [s.name, s.correct, s.total])).toEqual([['Maths', 2, 2], ['English', 0, 1]]);
    expect(p.week.map(d => d.answered)).toEqual([0, 0, 0, 0, 0, 0, 3]);
    expect(p.week[0].day).toBe('2026-12-18');
  });
});
