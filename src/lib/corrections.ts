// Apply an AI's "double-check" reply: corrected questions come back with their original numbers.
import { parseQuestions } from './parse';
import type { Question, Quiz } from './types';

export type CorrectionResult = { kind: 'all-correct' } | { kind: 'none' } | { kind: 'updated'; quiz: Quiz; numbers: number[] };

const key = (s: string) =>
  s
    .toLowerCase()
    .replace(/\$|\\[a-z]+|\*\*/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .slice(0, 40);

function similar(a: Question, b: Question): boolean {
  const ka = key(a.q);
  const kb = key(b.q);
  if (ka && kb && (ka === kb || ka.startsWith(kb.slice(0, 20)) || kb.startsWith(ka.slice(0, 20)))) return true;
  // The AI may reword a question it fixed; the same options still identify it.
  const oa = a.options.map(key).sort().join('|');
  const ob = b.options.map(key).sort().join('|');
  return oa.length > 0 && oa === ob;
}

export function applyCorrections(quiz: Quiz, reply: string): CorrectionResult {
  const parsed = parseQuestions(reply).quiz.questions.filter(q => q.answer !== null && q.options.length >= 2);
  if (!parsed.length) return /all\s+(the\s+)?answers\s+are\s+correct/i.test(reply) ? { kind: 'all-correct' } : { kind: 'none' };

  const questions = quiz.questions.map(q => ({ ...q }));
  const numbers: number[] = [];
  for (const fix of parsed) {
    const num = fix.orig_n ?? fix.n;
    let idx = questions.findIndex(q => (q.orig_n ?? q.n) === num && similar(q, fix));
    if (idx < 0) idx = questions.findIndex(q => similar(q, fix));
    if (idx < 0) continue;
    const old = questions[idx];
    questions[idx] = {
      ...old,
      q: fix.q || old.q,
      options: fix.options.length >= 2 ? fix.options : old.options,
      answer: fix.answer,
      explanation: fix.explanation ?? old.explanation ?? null,
      extra: { ...(old.extra ?? {}), corrected_from: old.answer },
    };
    numbers.push(old.n);
  }
  if (!numbers.length) return { kind: 'none' };
  return { kind: 'updated', quiz: { ...quiz, questions, updated: new Date().toISOString() }, numbers };
}
