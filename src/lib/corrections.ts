// Apply an AI's "double-check" reply: corrected questions come back with their original numbers.
import { parseQuestions } from './parse';
import { isDisputed, optionMap } from './grade';
import type { Question, Quiz } from './types';

export type CorrectionResult = { kind: 'all-correct' } | { kind: 'none' } | { kind: 'updated'; quiz: Quiz; numbers: number[] };

const key = (s: string) =>
  s
    .toLowerCase()
    .replace(/\$|\\[a-z]+|\*\*/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .slice(0, 40);

export function similar(a: Question, b: Question): boolean {
  const ka = key(a.q);
  const kb = key(b.q);
  if (ka && kb && (ka === kb || ka.startsWith(kb.slice(0, 20)) || kb.startsWith(ka.slice(0, 20)))) return true;
  // The AI may reword a question it fixed; the same options still identify it.
  const oa = a.options.map(key).sort().join('|');
  const ob = b.options.map(key).sort().join('|');
  return oa.length > 0 && oa === ob;
}

/** Strict text: only spacing, $ signs, bold marks and end punctuation are ignored ("2+3" and "2-3" stay different). */
const exact = (s: string) =>
  s
    .toLowerCase()
    .replace(/\$|\*\*|\s+/g, '')
    .replace(/[.:?،۔؟]+$/u, '');

const sameOptions = (a: Question, b: Question) =>
  a.options.length > 0 && a.options.map(exact).sort().join('|') === b.options.map(exact).sort().join('|');

/**
 * Surely the same question, not just one that starts alike ("Which of the following…"):
 * the same text, or the same options with a similar beginning.
 */
export function sameQuestion(a: Question, b: Question): boolean {
  const ta = exact(a.q);
  const tb = exact(b.q);
  if (ta && ta === tb) return true;
  if (!sameOptions(a, b)) return false;
  return !ta || !tb || key(a.q).slice(0, 20) === key(b.q).slice(0, 20);
}

/** The one item that passes, or -1 when none or several do. */
function onlyIndex<T>(list: T[], test: (x: T) => boolean): number {
  const i = list.findIndex(test);
  return i >= 0 && list.findIndex((x, k) => k > i && test(x)) < 0 ? i : -1;
}

/** A new version of a question arrived with a usable answer: the student's own dispute about the old one is settled. */
function settled(extra: Question['extra']): Record<string, unknown> {
  const { disputed: _d, key_was: _k, ...rest } = extra ?? {};
  return rest;
}

export function applyCorrections(quiz: Quiz, reply: string): CorrectionResult {
  const parsed = parseQuestions(reply).quiz.questions.filter(q => q.answer !== null && q.options.length >= 2);
  if (!parsed.length) return /all\s+(the\s+)?answers\s+are\s+correct/i.test(reply) ? { kind: 'all-correct' } : { kind: 'none' };

  const questions = quiz.questions.map(q => ({ ...q }));
  const numbers: number[] = [];
  let matched = 0;
  for (const fix of parsed) {
    // The double-check prompt numbers questions by their place in the quiz, so that number comes first.
    const num = fix.orig_n ?? fix.n;
    let idx = questions.findIndex(q => q.n === num && similar(q, fix));
    if (idx < 0) idx = questions.findIndex(q => q.orig_n === num && similar(q, fix));
    // Without a matching number, only a sure match counts: never overwrite a question that merely starts alike.
    if (idx < 0) idx = questions.findIndex(q => sameQuestion(q, fix));
    if (idx < 0) idx = onlyIndex(questions, q => sameOptions(q, fix));
    if (idx < 0) continue;
    matched++;
    const old = questions[idx];
    // Some AIs send every question back. One that says nothing new isn't a correction.
    const sameText = exact(old.q) === exact(fix.q) && old.options.map(exact).join('|') === fix.options.map(exact).join('|');
    if (sameText && old.answer === fix.answer && !isDisputed(old) && (!fix.explanation || fix.explanation === old.explanation)) continue;
    const options = fix.options.length >= 2 ? fix.options : old.options;
    questions[idx] = {
      ...old,
      q: fix.q || old.q,
      options,
      answer: fix.answer,
      explanation: fix.explanation ?? old.explanation ?? null,
      extra: { ...settled(old.extra), corrected_from: old.answer },
    };
    numbers.push(old.n);
  }
  if (!numbers.length) return { kind: matched ? 'all-correct' : 'none' };
  return { kind: 'updated', quiz: { ...quiz, questions, updated: new Date().toISOString() }, numbers };
}

export interface MergeResult {
  quiz: Quiz;
  added: number;
  replaced: number[];
}

/**
 * "Add to quiz": questions from a new paste are appended (later parts of a big set, extra practice),
 * except ones that match an existing question by number and text: those replace it (the AI resent a fixed copy).
 * Existing questions keep their positions, so past attempts still line up.
 */
export function mergeQuestions(quiz: Quiz, incoming: Question[]): MergeResult {
  const questions = quiz.questions.map(q => ({ ...q }));
  const replaced: number[] = [];
  let added = 0;
  const existing = quiz.questions;
  for (const q of incoming) {
    const num = q.orig_n ?? q.n;
    let idx = existing.findIndex(o => (o.orig_n ?? o.n) === num && sameQuestion(o, q));
    if (idx < 0) idx = existing.findIndex(o => o.n === num && sameQuestion(o, q));
    if (idx >= 0) {
      const old = questions[idx];
      // Only take what the new copy really has, so a half-broken resend can't wipe good data.
      const options = q.options.length >= 2 ? q.options : old.options;
      const answered = q.answer !== null && q.options.length >= 2;
      const answer = answered ? q.answer : old.answer === null ? null : optionMap(old, { ...old, options })[old.answer] ?? null;
      const { orig_n: _n, ...fresh } = q;
      questions[idx] = {
        ...old,
        ...fresh,
        n: old.n,
        q: q.q || old.q,
        options,
        answer,
        explanation: q.explanation ?? old.explanation ?? null,
        section: q.section ?? old.section,
        extra: { ...(answered ? settled(old.extra) : old.extra), ...(q.extra ?? {}) },
      };
      replaced.push(old.n);
    } else {
      // A brand-new question; keep its own number only if it doesn't clash.
      const n = questions.length + 1;
      const { orig_n: _, ...rest } = q;
      questions.push({ ...rest, n, ...(num !== n ? { orig_n: num } : {}) });
      added++;
    }
  }
  return { quiz: { ...quiz, questions, updated: new Date().toISOString() }, added, replaced };
}
