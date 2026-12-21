import type { Attempt, Marking, Question, Quiz } from './types';

export const DEFAULT_MARKING: Marking = { correct: 1, wrong: 0 };

/** The user said the answer key is wrong and they aren't sure of the right one: left out of the score. */
export const isDisputed = (q: Question) => q.extra?.disputed === true;

export function gradeable(q: Question) {
  return q.answer !== null && q.options.length >= 2 && !isDisputed(q);
}

export const isDefaultMarking = (m?: Marking) => !m || (m.correct === 1 && m.wrong === 0);

/** The marking an attempt was taken with. Attempts saved before marking existed had 1 mark each, whatever the quiz says now. */
export const markingOf = (a: Attempt): Marking => a.marking ?? DEFAULT_MARKING;

/** Marked score: correct × marks − wrong × penalty. Skipped questions score 0. */
export function markedScore(b: { correct: number; wrong: number; skipped: number }, m: Marking = DEFAULT_MARKING) {
  const round = (n: number) => Math.round(n * 100) / 100;
  return { score: round(b.correct * m.correct - b.wrong * m.wrong), max: round((b.correct + b.wrong + b.skipped) * m.correct) };
}

const sameText = (a: string | undefined, b: string | undefined) =>
  a !== undefined && b !== undefined && a.replace(/\$|\*\*|\s+/g, '').toLowerCase() === b.replace(/\$|\*\*|\s+/g, '').toLowerCase();

/**
 * Where each old option is after a question was corrected or replaced (null = gone).
 * Saved answers point at options by position, so a new order must move them along.
 */
export function optionMap(old: Question, next: Question): (number | null)[] {
  const taken = new Set<number>();
  const map: (number | null)[] = old.options.map((o, i) => (sameText(o, next.options[i]) ? (taken.add(i), i) : null));
  old.options.forEach((o, i) => {
    if (map[i] !== null) return;
    const j = next.options.findIndex((x, k) => !taken.has(k) && sameText(o, x));
    if (j >= 0) {
      map[i] = j;
      taken.add(j);
    }
  });
  // Reworded in place: still the same option, unless the new text is what makes it the right answer.
  // Then whoever picked the old text didn't pick this.
  old.options.forEach((_, i) => {
    if (map[i] !== null || taken.has(i) || i >= next.options.length) return;
    if (next.answer === i && old.answer !== i) return;
    map[i] = i;
  });
  return map;
}

/** Keep an attempt's answers on the options the student picked after the quiz's questions changed. */
export function moveAnswers(old: Quiz, next: Quiz, attempt: Attempt): Attempt {
  let answers = attempt.answers;
  for (const qi of attempt.order) {
    const a = old.questions[qi];
    const b = next.questions[qi];
    const rec = attempt.answers[qi];
    if (!a || !b || rec?.choice == null || a.options === b.options) continue;
    const choice = optionMap(a, b)[rec.choice] ?? null;
    if (choice === rec.choice) continue;
    if (answers === attempt.answers) answers = { ...answers };
    answers[qi] = choice === null ? { ...rec, choice, removed_option: a.options[rec.choice] } : { ...rec, choice };
  }
  return answers === attempt.answers ? attempt : { ...attempt, answers };
}

/** Re-score every finished attempt after the answer key changed. */
export function regradeAll(quiz: Quiz, attempts: Attempt[]): Attempt[] {
  return attempts.filter(a => a.status === 'done').map(a => grade(quiz, a));
}

/** Fill in correct/score/graded. Pure; returns a new attempt. */
export function grade(quiz: Quiz, attempt: Attempt): Attempt {
  let score = 0;
  let graded = 0;
  const answers = { ...attempt.answers };
  attempt.order.forEach(qi => {
    const q = quiz.questions[qi];
    if (!q || !gradeable(q)) {
      // e.g. a question disputed after grading: it no longer counts either way.
      if (answers[qi]) {
        const { correct: _, ...rest } = answers[qi];
        answers[qi] = rest;
      }
      return;
    }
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
