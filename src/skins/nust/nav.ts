// Moving between questions in the NUST-like skin. Pure functions over positions in the test.
import type { Quiz } from '../../lib/types';

export const FILTERS = ['all', 'attempted', 'review', 'unattempted'] as const;
export type Filter = (typeof FILTERS)[number];

export const inFilter = (f: Filter, answered: boolean, marked: boolean) => f === 'all' || (f === 'attempted' ? answered : f === 'review' ? marked : !answered);

/** The nearest listed position before or after `pos`. `pos` itself may have left the list (just answered, say). */
export function step(list: number[], pos: number, dir: 1 | -1): number | null {
  const ahead = list.filter(p => (p - pos) * dir > 0);
  if (!ahead.length) return null;
  return dir === 1 ? ahead[0] : ahead[ahead.length - 1];
}

/** Where each section starts. Empty when questions are shuffled, so one section is spread through the test. */
export function sectionsOf(quiz: Quiz, order: number[]): { name: string; start: number }[] {
  const out: { name: string; start: number }[] = [];
  order.forEach((qi, start) => {
    const name = quiz.questions[qi]?.section?.trim() ?? '';
    if (!out.length || out[out.length - 1].name !== name) out.push({ name, start });
  });
  return new Set(out.map(s => s.name)).size === out.length ? out : [];
}
