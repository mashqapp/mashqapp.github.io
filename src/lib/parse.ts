// Lenient importer for AI-written MCQs. See docs/FORMAT.md.
// Repairs what is safe, reports the rest; blocks only when nothing could be read.
import { jsonrepair } from 'jsonrepair';
import type { Issue, ParseResult, Question, Repair } from './types';

const LETTERS = 'ABCDEF';

/* ---------------------------------------------------------------- helpers */

/** Light normalisation for comparing texts: keeps signs and symbols, ignores case, spacing, bold and end punctuation. */
const norm = (s: string) =>
  s.toLowerCase().replace(/\*\*/g, '').replace(/\s+/g, ' ').replace(/^[\s.]+|[\s.?!:;]+$/g, '').trim();

/** Strip markdown decoration that AIs wrap around labels. */
function cleanLine(line: string): string {
  let s = line.trim();
  s = s.replace(/^>\s*/, ''); // quote
  s = s.replace(/^[-*•]\s+(?=\S)/, ''); // bullet
  // **Q1.** text  /  __A)__ text  /  **Answer:** B
  s = s.replace(/^(\*\*|__)(.+?)\1/, '$2');
  s = s.replace(/^(\*\*|__)/, '');
  return s.trim();
}

function stripFences(text: string): string {
  return text.replace(/^\s*```[\w-]*\s*$/gm, '');
}

/** Turn "B", "(b)", "B) -1", "Option B", "b. text", an option's text, or an index into an option index. */
export function resolveAnswer(raw: unknown, options: string[]): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number' && Number.isInteger(raw)) {
    return raw >= 0 && raw < options.length ? raw : null;
  }
  let s = String(raw).trim().replace(/\*\*/g, '').replace(/[✅✓✔]/gu, '').trim();
  if (!s) return null;
  s = s.replace(/^(?:the\s+)?(?:correct\s+)?(?:answer|option|choice)\s*(?:is)?\s*[:：-]?\s*/i, '');
  const m = s.match(/^\(?([A-Fa-f])\)?(?:$|[\s.):,\]-])/);
  if (m) {
    const i = LETTERS.indexOf(m[1].toUpperCase());
    if (i < options.length) return i;
    return -1; // a letter, but not one of the options
  }
  if (/^\d+$/.test(s)) {
    // "2" — ambiguous; AIs that write a number usually mean 1-based.
    const k = parseInt(s, 10);
    if (k >= 1 && k <= options.length) return k - 1;
  }
  const ns = norm(s);
  if (ns) {
    const exact = options.findIndex(o => norm(o) === ns);
    if (exact >= 0) return exact;
  }
  return null;
}

const CORRECT_MARK = /\s*(?:✅|✔️?|✓|\((?:correct|right|ans(?:wer)?)\)|\[(?:correct|right)\]|←\s*correct)\s*$/iu;

/* ------------------------------------------------------- plain-text parser */

const RE = {
  title: /^title\s*[:：]\s*(.+)$/i,
  section: /^(?:section\s*[:：]\s*|#{1,3}\s+)(.+)$/i,
  question: /^(?:#{1,4}\s*)?(?:q(?:uestion)?\s*(?:no\.?\s*)?(\d+)\s*[.:)\-–—]?|(\d+)\s*[.:)\-–—](?=\s|$))\s*(.*)$/i,
  option: /^(?:\(([A-Fa-f])\)|([A-Fa-f])\s*[.):\]](?=\s|$))\s*(.*)$/,
  answer: /^(?:✅\s*)?(?:correct\s+)?(?:answer|ans)\b\.?\s*(?:is\s*)?[:：\-=]?\s*(.+)$/i,
  explanation: /^(?:explanation|reason|why|solution|rationale)\s*[:：\-]\s*(.*)$/i,
  keyHeader: /^(?:answer\s*key|answers|key)\s*[:：]?\s*$/i,
};

interface Draft {
  orig_n?: number;
  q: string[];
  options: string[];
  answerRaw?: string;
  marked?: number;
  explanation: string[];
  section?: string;
  /** Started without a number (Aiken style); dropped if it never gets options. */
  loose?: boolean;
}

/** Split "A) 1   B) -1   C) i   D) 0" written on one line. */
function splitInlineOptions(rest: string): string[] {
  return rest.split(/\s{1,}(?=\(?[B-F]\s*[.)]\s)/);
}

function parsePlain(text: string, issues: Issue[], repairs: Repair[]) {
  const lines = stripFences(text).replace(/\r\n?/g, '\n').split('\n');
  let title: string | undefined;
  let section: string | undefined;
  const drafts: Draft[] = [];
  let cur: Draft | null = null;
  let mode: 'q' | 'opt' | 'ans' | 'exp' | 'key' | 'none' = 'none';
  const key: Record<number, string> = {};

  const push = () => {
    if (cur && (cur.q.length || cur.options.length) && !(cur.loose && cur.options.length < 2)) drafts.push(cur);
    cur = null;
  };

  for (const rawLine of lines) {
    const line = cleanLine(rawLine);
    if (!line) {
      if (mode === 'exp') mode = 'ans';
      // A loose paragraph with no options yet was chatter, not a question.
      if (cur?.loose && !cur.options.length) {
        cur = null;
        mode = 'none';
      }
      continue;
    }
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(line)) continue;

    // Answer key block at the end: "1. B  2. C" or "1-B, 2-C".
    if (RE.keyHeader.test(line)) {
      push();
      mode = 'key';
      continue;
    }
    if (mode === 'key') {
      const pairs = [...line.matchAll(/(\d+)\s*[.):\-–]\s*\(?([A-Fa-f])\)?(?![\w])/g)];
      if (pairs.length) {
        for (const p of pairs) key[parseInt(p[1], 10)] = p[2];
        continue;
      }
      mode = 'none';
    }

    let m: RegExpMatchArray | null;

    if (!drafts.length && !cur && (m = line.match(RE.title))) {
      title = m[1].trim();
      continue;
    }
    if (!drafts.length && !cur && /^#\s+\S/.test(line) && !RE.question.test(line.replace(/^#\s+/, ''))) {
      title = line.replace(/^#\s+/, '').trim();
      continue;
    }

    // Question start. A bare "2." only counts when we are not in the middle of a question's text.
    if ((m = line.match(RE.question))) {
      const isNumbered = Boolean(m[1]); // "Q2" style: always a question
      const startsNew = isNumbered || mode !== 'q' || (cur?.options.length ?? 0) > 0;
      if (startsNew && (m[3].trim() || isNumbered)) {
        push();
        cur = { orig_n: parseInt(m[1] || m[2], 10), q: m[3].trim() ? [m[3].trim()] : [], options: [], explanation: [], section };
        mode = 'q';
        continue;
      }
    }

    if ((m = line.match(RE.section)) && !RE.question.test(m[1])) {
      if (!cur || mode === 'ans' || mode === 'exp') {
        push();
        section = m[1].replace(/[*_]/g, '').trim();
        mode = 'none';
        continue;
      }
    }

    if (cur) {
      if ((m = line.match(RE.answer)) && cur.options.length) {
        cur.answerRaw = m[1].trim();
        mode = 'ans';
        // "Answer: B. Explanation: ..." on one line
        const ex = cur.answerRaw.match(/^(.*?)\s*(?:explanation|reason|because)\s*[:：-]\s*(.+)$/i);
        if (ex) {
          cur.answerRaw = ex[1];
          cur.explanation.push(ex[2]);
          mode = 'exp';
        }
        continue;
      }
      if ((m = line.match(RE.explanation))) {
        if (m[1]) cur.explanation.push(m[1].trim());
        mode = 'exp';
        continue;
      }
      if ((m = line.match(RE.option)) && mode !== 'exp') {
        const letter = (m[1] || m[2]).toUpperCase();
        const idx = LETTERS.indexOf(letter);
        // Only accept the next expected letter (or a restart at A for the first option).
        if (idx === cur.options.length) {
          const parts = idx === 0 ? splitInlineOptions(m[3]) : [m[3]];
          parts.forEach((p, k) => {
            let t = k === 0 ? p : p.replace(/^\(?[B-F]\s*[.)]\s*/, '');
            t = t.trim();
            if (CORRECT_MARK.test(t)) {
              t = t.replace(CORRECT_MARK, '').trim();
              cur!.marked = cur!.options.length;
            }
            cur!.options.push(t);
          });
          mode = 'opt';
          continue;
        }
      }
      // Continuation lines.
      if (mode === 'q') {
        cur.q.push(line);
        continue;
      }
      if (mode === 'exp') {
        cur.explanation.push(line);
        continue;
      }
      if (mode === 'opt' && cur.options.length && !/^(?:sure|here|note|i hope|let me)/i.test(line)) {
        // A wrapped option. Only if short, to avoid swallowing chatter.
        if (line.length < 200) {
          cur.options[cur.options.length - 1] += ' ' + line;
          continue;
        }
      }
    }
    // An unnumbered line after a finished question (or at the start) may begin an Aiken-style question.
    // If no options follow, it was chatter and is dropped.
    if (!cur || mode === 'ans' || mode === 'none') {
      push();
      cur = { q: [line], options: [], explanation: [], section, loose: true };
      mode = 'q';
    }
  }
  push();

  const keyUsed = Object.keys(key).length > 0;
  if (keyUsed) repairs.push({ code: 'answer-key' });

  const questions: Question[] = drafts.map((d, i) => {
    const options = d.options.map(o => o.trim());
    let answer: number | null = null;
    let rawAns = d.answerRaw ?? (d.orig_n !== undefined ? key[d.orig_n] : undefined) ?? key[i + 1];
    if (rawAns !== undefined) {
      const r = resolveAnswer(rawAns, options);
      if (r === -1) {
        issues.push({ level: 'major', code: 'answer-not-option', n: i + 1, p: { answer: rawAns, count: options.length }, msg: `Answer is "${rawAns}" but there ${options.length === 1 ? 'is only 1 option' : `are only ${options.length} options`}.` });
      } else if (r === null) {
        issues.push({ level: 'major', code: 'answer-unreadable', n: i + 1, p: { answer: rawAns }, msg: `Couldn't read the answer "${rawAns}".` });
      } else answer = r;
    } else if (d.marked !== undefined) {
      answer = d.marked;
      repairs.push({ code: 'marked-answer', n: i + 1 });
    }
    return {
      n: i + 1,
      ...(d.orig_n !== undefined && d.orig_n !== i + 1 ? { orig_n: d.orig_n } : {}),
      q: d.q.join('\n').trim(),
      options,
      answer,
      explanation: d.explanation.length ? d.explanation.join('\n').trim() : null,
      type: 'mcq' as const,
      ...(d.section ? { section: d.section } : {}),
    };
  });

  return { title, questions };
}

/* ------------------------------------------------------------ JSON parser */

/** Fix LaTeX single backslashes before JSON.parse: "\sqrt" is an invalid escape and "\frac" would become form-feed + "rac". */
function escapeLatexBackslashes(raw: string): { text: string; changed: boolean } {
  let changed = false;
  let inString = false;
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (!inString) {
      if (c === '"') inString = true;
      out += c;
      continue;
    }
    if (c === '"') {
      inString = false;
      out += c;
      continue;
    }
    if (c !== '\\') {
      out += c;
      continue;
    }
    const next = raw[i + 1] ?? '';
    const after = raw.slice(i + 2, i + 6);
    // Valid JSON escapes that are clearly meant as escapes.
    if (next === '"' || next === '\\' || next === '/') {
      out += c + next;
      i++;
      continue;
    }
    if (next === 'u' && /^[0-9a-fA-F]{4}$/.test(after)) {
      out += c + next;
      i++;
      continue;
    }
    // \n, \t, \r, \b, \f followed by a letter are almost always LaTeX (\nu, \times, \right, \beta, \frac);
    // followed by anything else they are real escapes.
    if ('ntrbf'.includes(next) && next !== '' && !/[a-zA-Z]/.test(raw[i + 2] ?? '')) {
      out += c + next;
      i++;
      continue;
    }
    if ('ntrbf'.includes(next) && next !== '') {
      // \n + letter: a newline before a word ("\nThe") is also common. Treat as LaTeX only for known commands.
      const word = (next + raw.slice(i + 2).match(/^[a-zA-Z]*/)![0]);
      if (!LATEX_N_T_R_B_F.has(word)) {
        out += c + next;
        i++;
        continue;
      }
    }
    out += '\\\\';
    changed = true;
  }
  return { text: out, changed };
}

const LATEX_N_T_R_B_F = new Set([
  'nu', 'neq', 'ne', 'nabla', 'notin', 'not', 'neg', 'nleq', 'ngeq', 'nexists', 'newline',
  'times', 'theta', 'Theta', 'tan', 'tanh', 'text', 'textbf', 'textit', 'to', 'tau', 'triangle', 'therefore', 'tilde', 'top', 'tfrac',
  'rho', 'right', 'rightarrow', 'Rightarrow', 'rangle', 'rceil', 'rfloor', 'rm', 'rvert',
  'beta', 'bar', 'begin', 'binom', 'because', 'bf', 'bmod', 'bot', 'boxed', 'bigcup', 'bigcap', 'big', 'Big',
  'frac', 'forall', 'flat', 'frak',
]);

function asString(v: unknown): string | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return undefined;
}

const Q_KNOWN = new Set(['n', 'q', 'question', 'text', 'stem', 'prompt', 'options', 'choices', 'answers', 'answer', 'correct', 'correct_answer', 'correctAnswer', 'ans', 'key', 'explanation', 'reason', 'solution', 'rationale', 'topic', 'difficulty', 'image', 'type', 'option_a', 'option_b', 'option_c', 'option_d', 'option_e', 'option_f', 'a', 'b', 'c', 'd', 'e', 'f', 'A', 'B', 'C', 'D', 'E', 'F', 'id', 'number', 'no']);

function readOptions(o: Record<string, unknown>): { options: string[]; correctFromObj?: number } {
  const src = o.options ?? o.choices ?? (Array.isArray(o.answers) ? o.answers : undefined);
  if (Array.isArray(src)) {
    let correct: number | undefined;
    const options = src.map((x, i) => {
      if (x && typeof x === 'object') {
        const r = x as Record<string, unknown>;
        if (r.correct === true || r.is_correct === true || r.isCorrect === true) correct = i;
        return asString(r.text ?? r.option ?? r.value ?? r.label) ?? '';
      }
      return asString(x) ?? '';
    });
    return { options: options.map(s => s.replace(/^\(?[A-Fa-f]\s*[.)]\s+/, '')), correctFromObj: correct };
  }
  if (src && typeof src === 'object') {
    const r = src as Record<string, unknown>;
    const keys = Object.keys(r).filter(k => /^[A-Fa-f]$/.test(k)).sort((a, b) => a.toUpperCase().localeCompare(b.toUpperCase()));
    if (keys.length) return { options: keys.map(k => asString(r[k]) ?? '') };
    return { options: Object.values(r).map(v => asString(v) ?? '') };
  }
  // option_a … or A/B/C/D at the top level of the question.
  for (const pat of [(l: string) => `option_${l.toLowerCase()}`, (l: string) => l, (l: string) => l.toLowerCase()]) {
    const opts: string[] = [];
    for (const l of LETTERS) {
      const v = asString(o[pat(l)]);
      if (v === undefined) break;
      opts.push(v);
    }
    if (opts.length >= 2) return { options: opts };
  }
  return { options: [] };
}

function parseJson(text: string, issues: Issue[], repairs: Repair[]) {
  let body = stripFences(text).trim();
  const start = body.search(/[[{]/);
  if (start > 0) {
    repairs.push({ code: 'text-before-json' });
    body = body.slice(start);
  }
  const lastObj = Math.max(body.lastIndexOf('}'), body.lastIndexOf(']'));
  if (lastObj >= 0 && lastObj < body.length - 1) {
    if (body.slice(lastObj + 1).trim()) repairs.push({ code: 'text-after-json' });
    body = body.slice(0, lastObj + 1);
  }
  body = body.replace(/[“”]/g, '"');

  const esc = escapeLatexBackslashes(body);
  if (esc.changed) repairs.push({ code: 'latex-backslashes' });

  let data: unknown;
  try {
    data = JSON.parse(esc.text);
  } catch {
    try {
      data = JSON.parse(jsonrepair(esc.text));
      repairs.push({ code: 'json-repaired' });
    } catch {
      return null;
    }
  }

  // Control characters left in strings mean a LaTeX command slipped through as an escape.
  const fixCtl = (s: string) =>
    s.replace(/\f/g, '\\f').replace(/\x08/g, '\\b').replace(/\$[^$]*\$/g, m => m.replace(/\t/g, '\\t').replace(/\r/g, '\\r').replace(/\n/g, '\\n'));

  const root: Record<string, unknown> = Array.isArray(data) ? { questions: data } : ((data ?? {}) as Record<string, unknown>);
  const inner = (root.quiz && typeof root.quiz === 'object' ? root.quiz : root) as Record<string, unknown>;

  type Group = { name?: string; questions: unknown[] };
  const groups: Group[] = [];
  if (Array.isArray(inner.sections)) {
    for (const s of inner.sections as Record<string, unknown>[]) {
      const qs = s?.questions ?? s?.mcqs;
      if (Array.isArray(qs)) groups.push({ name: asString(s.name ?? s.title), questions: qs });
    }
  }
  for (const k of ['questions', 'mcqs', 'items', 'data']) {
    if (Array.isArray(inner[k])) groups.push({ questions: inner[k] as unknown[] });
  }

  const questions: Question[] = [];
  for (const g of groups) {
    for (const item of g.questions) {
      if (!item || typeof item !== 'object') continue;
      const o = item as Record<string, unknown>;
      const qText = asString(o.q ?? o.question ?? o.text ?? o.stem ?? o.prompt);
      const { options, correctFromObj } = readOptions(o);
      if (!qText && !options.length) continue;
      const i = questions.length;
      const rawAns = o.answer ?? o.correct_answer ?? o.correctAnswer ?? o.correct ?? o.ans ?? o.key;
      let answer: number | null = null;
      if (correctFromObj !== undefined) answer = correctFromObj;
      else if (rawAns !== undefined && rawAns !== null && rawAns !== '') {
        // A number in JSON is usually a 0-based index; a numeric string is usually 1-based.
        const r = resolveAnswer(rawAns, options);
        if (r === -1) issues.push({ level: 'major', code: 'answer-not-option', n: i + 1, p: { answer: String(rawAns), count: options.length }, msg: `Answer is "${String(rawAns)}" but there are only ${options.length} options.` });
        else if (r === null) issues.push({ level: 'major', code: 'answer-unreadable', n: i + 1, p: { answer: String(rawAns) }, msg: `Couldn't read the answer "${String(rawAns)}".` });
        else answer = r;
      }
      const extra: Record<string, unknown> = {};
      for (const k of Object.keys(o)) if (!Q_KNOWN.has(k)) extra[k] = o[k];
      const origN = typeof o.n === 'number' ? o.n : undefined;
      questions.push({
        n: i + 1,
        ...(origN !== undefined && origN !== i + 1 ? { orig_n: origN } : {}),
        q: fixCtl(qText ?? ''),
        options: options.map(fixCtl),
        answer,
        explanation: asString(o.explanation ?? o.reason ?? o.solution ?? o.rationale) !== undefined ? fixCtl(asString(o.explanation ?? o.reason ?? o.solution ?? o.rationale)!) : null,
        ...(asString(o.topic) ? { topic: asString(o.topic) } : {}),
        ...(asString(o.difficulty) ? { difficulty: asString(o.difficulty) } : {}),
        ...(asString(o.image) ? { image: asString(o.image) } : {}),
        type: 'mcq',
        ...(g.name ? { section: g.name } : {}),
        ...(Object.keys(extra).length ? { extra } : {}),
      });
    }
  }

  const QUIZ_KNOWN = new Set(['schema', 'id', 'title', 'subtitle', 'subject', 'topics', 'level', 'exam', 'time_limit', 'source', 'note', 'sections', 'questions', 'mcqs', 'items', 'data', 'quiz']);
  const extra: Record<string, unknown> = {};
  for (const k of Object.keys(inner)) if (!QUIZ_KNOWN.has(k)) extra[k] = inner[k];

  return {
    title: asString(inner.title),
    meta: {
      subtitle: asString(inner.subtitle),
      subject: asString(inner.subject),
      topics: Array.isArray(inner.topics) ? (inner.topics as unknown[]).map(String) : undefined,
      level: asString(inner.level),
      exam: asString(inner.exam),
      time_limit: typeof inner.time_limit === 'number' && inner.time_limit > 0 ? inner.time_limit : undefined,
      source: asString(inner.source),
      note: asString(inner.note),
      extra: Object.keys(extra).length ? extra : undefined,
    },
    questions,
  };
}

/* ------------------------------------------------------------------ checks */

function check(questions: Question[], issues: Issue[], expected?: number) {
  const seen = new Map<string, number>();
  let answeredCount = 0;
  questions.forEach((q, i) => {
    const n = i + 1;
    if (!q.q.trim()) issues.push({ level: 'major', code: 'no-text', n, msg: 'Question has no text.' });
    if (q.options.length < 2) {
      const last = i === questions.length - 1;
      issues.push(
        last
          ? { level: 'major', code: 'cut-off', n, p: { count: q.options.length }, msg: `The last question looks cut off (${q.options.length} option${q.options.length === 1 ? '' : 's'}). The AI may have stopped mid-reply.` }
          : { level: 'major', code: 'few-options', n, p: { count: q.options.length }, msg: `Only ${q.options.length} option${q.options.length === 1 ? '' : 's'}. It can't be answered.` },
      );
    }
    if (q.answer === null && q.options.length >= 2 && !issues.some(x => x.n === n && x.code.startsWith('answer'))) {
      const last = i === questions.length - 1 && questions.length > 1;
      issues.push(
        last && questions.slice(0, -1).every(x => x.answer !== null)
          ? { level: 'major', code: 'cut-off-answer', n, msg: 'The last question has no answer. The AI may have stopped mid-reply.' }
          : { level: 'major', code: 'no-answer', n, msg: 'No answer given. This question will not be scored.' },
      );
    }
    if (q.answer !== null) answeredCount++;
    const key = norm(q.q);
    if (key && seen.has(key)) issues.push({ level: 'minor', code: 'duplicate', n, p: { of: seen.get(key)! }, msg: `Same question as Q${seen.get(key)}.` });
    else if (key) seen.set(key, n);
    const optSeen = new Set<string>();
    for (const o of q.options) {
      const k = norm(o);
      if (k && optSeen.has(k)) {
        issues.push({ level: 'minor', code: 'dup-option', n, p: { option: o.slice(0, 40) }, msg: `Two options are the same ("${o.slice(0, 40)}").` });
        break;
      }
      optSeen.add(k);
    }
    if (q.options.some(o => !o.trim()) && q.options.length >= 2) issues.push({ level: 'minor', code: 'empty-option', n, msg: 'An option is empty.' });
  });
  if (questions.length && answeredCount === 0) {
    // Replace the per-question noise with one clear message.
    for (let k = issues.length - 1; k >= 0; k--) if (issues[k].code === 'no-answer') issues.splice(k, 1);
    issues.unshift({ level: 'major', code: 'no-answers-at-all', msg: 'No answers were found, so nothing can be scored. You can still take it as practice, or ask the AI to resend with answers.' });
  }
  if (expected && questions.length < expected) {
    issues.push({ level: 'major', code: 'fewer-than-asked', p: { found: questions.length, expected }, msg: `Found ${questions.length} of the ${expected} questions asked for.` });
  }
}

/* -------------------------------------------------------------- entry point */

export function looksLikeJson(text: string): boolean {
  const t = stripFences(text).trim();
  if (/^[[{]/.test(t)) return true;
  // Chatter then a JSON block.
  const i = t.search(/[[{]\s*["\n{]/);
  return i >= 0 && i < 400 && /"(?:q|question|questions|options|answer|title|sections|mcqs)"\s*:/.test(t);
}

export function parseQuestions(text: string, opts: { expected?: number } = {}): ParseResult {
  const issues: Issue[] = [];
  const repairs: Repair[] = [];
  const clean = text.replace(/^﻿/, '').replace(/ /g, ' ');

  let format: 'text' | 'json' = 'text';
  let title: string | undefined;
  let meta: Record<string, unknown> = {};
  let questions: Question[] = [];

  if (looksLikeJson(clean)) {
    const j = parseJson(clean, issues, repairs);
    if (j && j.questions.length) {
      format = 'json';
      title = j.title;
      meta = j.meta;
      questions = j.questions;
    }
  }
  if (!questions.length) {
    issues.length = 0;
    repairs.length = 0;
    const p = parsePlain(clean, issues, repairs);
    title = p.title;
    questions = p.questions;
    // A JSON-looking paste that only parsed as text: say so.
    if (looksLikeJson(clean) && questions.length) repairs.push({ code: 'json-as-text' });
  }

  if (!questions.length) {
    issues.push({
      level: 'block',
      code: 'nothing',
      ...(clean.trim() ? {} : { p: { empty: 1 } }),
      msg: clean.trim()
        ? "No questions found. Each question needs a number (Q1. or 1.) and options (A) B) C) D)) on their own lines."
        : 'Paste some questions first.',
    });
  } else {
    check(questions, issues, opts.expected);
  }

  if (!title) {
    const first = questions[0]?.q.replace(/\$[^$]*\$/g, '…').replace(/\s+/g, ' ').trim();
    title = first ? (first.length > 48 ? first.slice(0, 45).trimEnd() + '…' : first) : 'Untitled quiz';
    if (questions.length) repairs.push({ code: 'title-from-q1' });
  }

  const order = { block: 0, major: 1, minor: 2 } as const;
  issues.sort((a, b) => order[a.level] - order[b.level] || (a.n ?? 0) - (b.n ?? 0));

  const cleanMeta = Object.fromEntries(Object.entries(meta).filter(([, v]) => v !== undefined));
  return {
    format,
    quiz: { schema: 1, title, ...cleanMeta, questions },
    issues,
    repairs,
  };
}
