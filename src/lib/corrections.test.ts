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
