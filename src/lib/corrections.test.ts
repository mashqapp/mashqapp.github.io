import { describe, expect, it } from 'vitest';
import { applyCorrections } from './corrections';
import { parseQuestions } from './parse';
import type { Quiz } from './types';

const quiz = (): Quiz => ({
  ...parseQuestions(`Q1. What is 2+2?
A) 3
B) 4
C) 5
D) 6
Answer: A

Q2. Capital of Pakistan?
A) Lahore
B) Karachi
C) Islamabad
D) Quetta
Answer: C

Q3. $\\sqrt{9}$ equals
A) 3
B) 9
C) 81
D) 1
Answer: B`).quiz,
  id: 'q',
  created: '',
  updated: '',
});

describe('applyCorrections', () => {
  it('updates the questions the AI sent back, matched by number', () => {
    const r = applyCorrections(
      quiz(),
      `Here are the corrections:
\`\`\`
Q1. What is 2+2?
A) 3
B) 4
C) 5
D) 6
Answer: B
Explanation: 2+2 is 4, not 3.

Q3. $\\sqrt{9}$ equals
A) 3
B) 9
C) 81
D) 1
Answer: A
Explanation: The square root of 9 is 3.
\`\`\``,
    );
    expect(r.kind).toBe('updated');
    if (r.kind !== 'updated') return;
    expect(r.numbers).toEqual([1, 3]);
    expect(r.quiz.questions.map(q => q.answer)).toEqual([1, 2, 0]);
    expect(r.quiz.questions[0].explanation).toBe('2+2 is 4, not 3.');
    expect(r.quiz.questions[0].extra).toEqual({ corrected_from: 0 });
  });

  it('matches a reworded question by its options', () => {
    const r = applyCorrections(quiz(), `Q2. Which city is the capital of Pakistan?\nA) Lahore\nB) Karachi\nC) Islamabad\nD) Quetta\nAnswer: C`);
    expect(r.kind === 'updated' && r.numbers).toEqual([2]);
  });

  it('recognises "all correct" and replies with nothing usable', () => {
    expect(applyCorrections(quiz(), 'All answers are correct.').kind).toBe('all-correct');
    expect(applyCorrections(quiz(), 'Sorry, I cannot help with that.').kind).toBe('none');
    expect(applyCorrections(quiz(), 'Q9. Unrelated?\nA) a\nB) b\nC) c\nD) d\nAnswer: A').kind).toBe('none');
  });
});

import { mergeQuestions } from './corrections';
import { grade, markedScore, regradeAll } from './grade';
import type { Attempt } from './types';

const block = (from: number, to: number, ans = 'A') =>
  Array.from({ length: to - from + 1 }, (_, k) => `Q${from + k}. Question number ${from + k}?\nA) a${from + k}\nB) b\nC) c\nD) d\nAnswer: ${ans}`).join('\n\n');

describe('mergeQuestions (Add to quiz)', () => {
  it('appends part 2 after part 1, numbered on', () => {
    const base: Quiz = { ...parseQuestions(block(1, 25)).quiz, id: 'x', created: '', updated: '' };
    const r = mergeQuestions(base, parseQuestions(block(26, 50)).quiz.questions);
    expect(r.added).toBe(25);
    expect(r.replaced).toEqual([]);
    expect(r.quiz.questions.map(q => q.n)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    expect(r.quiz.questions[49].q).toBe('Question number 50?');
    expect(r.quiz.questions[49].orig_n).toBeUndefined();
  });

  it('replaces a resent copy of the same question and appends a fresh set that restarts at Q1', () => {
    const base: Quiz = { ...parseQuestions(block(1, 3)).quiz, id: 'x', created: '', updated: '' };
    const fixed = parseQuestions(block(2, 2, 'C')).quiz.questions;
    const r1 = mergeQuestions(base, fixed);
    expect(r1.replaced).toEqual([2]);
    expect(r1.added).toBe(0);
    expect(r1.quiz.questions[1].answer).toBe(2);
    const fresh = parseQuestions('Q1. Something new?\nA) 1\nB) 2\nC) 3\nD) 4\nAnswer: B').quiz.questions;
    const r2 = mergeQuestions(r1.quiz, fresh);
    expect(r2.added).toBe(1);
    expect(r2.quiz.questions[3]).toMatchObject({ n: 4, orig_n: 1, q: 'Something new?' });
  });
});

describe('marking and disputes', () => {
  const quiz: Quiz = { ...parseQuestions(block(1, 4)).quiz, id: 'x', created: '', updated: '' };
  const att: Attempt = {
    id: 'a', quiz_id: 'x', attempt: 1, mode: 'test', started: '', seconds: 0, order: [0, 1, 2, 3], total: 4, status: 'done',
    answers: { 0: { choice: 0 }, 1: { choice: 1 }, 2: { choice: 0 } },
  };

  it('negative marking: +4 / −1 with 2 right, 1 wrong, 1 skipped', () => {
    expect(markedScore({ correct: 2, wrong: 1, skipped: 1 }, { correct: 4, wrong: 1 })).toEqual({ score: 7, max: 16 });
    expect(markedScore({ correct: 0, wrong: 3, skipped: 0 }, { correct: 1, wrong: 0.25 })).toEqual({ score: -0.75, max: 3 });
  });

  it('a disputed question drops out of the score; a changed key re-scores', () => {
    expect(grade(quiz, att)).toMatchObject({ score: 2, graded: 4 });
    const disputed = { ...quiz, questions: quiz.questions.map((q, i) => (i === 1 ? { ...q, extra: { disputed: true } } : q)) };
    const [g] = regradeAll(disputed, [att]);
    expect(g).toMatchObject({ score: 2, graded: 3 });
    expect(g.answers[1].correct).toBeUndefined();
    const rekeyed = { ...quiz, questions: quiz.questions.map((q, i) => (i === 1 ? { ...q, answer: 1 } : q)) };
    expect(regradeAll(rekeyed, [att])[0]).toMatchObject({ score: 3, graded: 4 });
  });
});
