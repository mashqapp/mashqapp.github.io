import type { Attempt, Quiz } from './types';

export function gradeable(q: Quiz['questions'][number]) {
  return q.answer !== null && q.options.length >= 2;
}

/** Fill in correct/score/graded. Pure; returns a new attempt. */
export function grade(quiz: Quiz, attempt: Attempt): Attempt {
  let score = 0;
  let graded = 0;
  const answers = { ...attempt.answers };
  attempt.order.forEach(qi => {
    const q = quiz.questions[qi];
    if (!q || !gradeable(q)) return;
    graded++;
    const a = answers[qi];
    const correct = a?.choice != null && a.choice === q.answer;
    if (a) answers[qi] = { ...a, correct };
    if (correct) score++;
  });
  return { ...attempt, answers, score, graded };
}

export interface Breakdown {
  correct: number;
  wrong: number;
  skipped: number;
  ungraded: number;
}

export function breakdown(quiz: Quiz, attempt: Attempt): Breakdown {
  const b: Breakdown = { correct: 0, wrong: 0, skipped: 0, ungraded: 0 };
  for (const qi of attempt.order) {
    const q = quiz.questions[qi];
    if (!q || !gradeable(q)) {
      b.ungraded++;
      continue;
    }
    const c = attempt.answers[qi]?.choice;
    if (c == null) b.skipped++;
    else if (c === q.answer) b.correct++;
    else b.wrong++;
  }
  return b;
}
