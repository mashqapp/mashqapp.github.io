// Share links: a quiz compressed (lz-string) into the part of the address after `#`, which browsers never send to a server.
// Answers are scrambled so a curious friend can't read them off the link. This is NOT security: anyone who reads this
// file can unscramble them. The interface must never claim otherwise.
// Everything read from a link is untrusted: decodeShare() builds a fresh quiz from checked fields only.
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import type { Marking, Question, Quiz } from './types';

export const SHARE_VERSION = 1;
/** Longest address we offer as a link. Measured (docs/DATA.md): chat apps and older phones cope with this; beyond it, a file. */
export const LINK_MAX = 8000;
/** Longest address drawn as a QR code: beyond this the code gets too dense for a cheap phone camera to read off a screen. */
export const QR_MAX = 1000;

/** Limits on what a link may carry. Generous for real quizzes, small enough that a hostile link can't hurt. */
const MAX_IN = 200_000;
const MAX_JSON = 2_000_000;
const MAX_QUESTIONS = 500;
const MAX_TEXT = 6000;
const MAX_SHORT = 300;

export type SharedQuiz = Omit<Quiz, 'id' | 'created' | 'updated'>;

/** Payload shape (short keys keep links short): q = [question, options, scrambled answer or -1, explanation?, topic?, section?, difficulty?]. */
type Row = [string, string[], number, string?, string?, string?, string?];
interface Payload {
  v: number;
  t: string;
  st?: string;
  s?: string;
  tp?: string[];
  l?: string;
  e?: string;
  tl?: number;
  m?: [number, number];
  q: Row[];
}

function key(q: string, i: number, n: number): number {
  let h = 2166136261;
  const s = i + '\u0000' + q;
  for (let k = 0; k < s.length; k++) h = Math.imul(h ^ s.charCodeAt(k), 16777619) >>> 0;
  return h % n;
}
export const scramble = (answer: number | null, q: string, i: number, n: number) => (answer === null ? -1 : (answer + key(q, i, n)) % n);
export const unscramble = (v: number, q: string, i: number, n: number) => (v < 0 ? null : (v - key(q, i, n) + n) % n);

/** The part after `#/s/`. Only what a friend needs is sent: no notes, results, images or unknown fields. */
export function encodeShare(quiz: Pick<Quiz, 'title' | 'questions'> & Partial<Quiz>): string {
  const p: Payload = {
    v: SHARE_VERSION,
    t: quiz.title,
    ...(quiz.subtitle ? { st: quiz.subtitle } : {}),
    ...(quiz.subject ? { s: quiz.subject } : {}),
    ...(quiz.topics?.length ? { tp: quiz.topics } : {}),
    ...(quiz.level ? { l: quiz.level } : {}),
    ...(quiz.exam ? { e: quiz.exam } : {}),
    ...(quiz.time_limit ? { tl: quiz.time_limit } : {}),
    ...(quiz.marking ? { m: [quiz.marking.correct, quiz.marking.wrong] as [number, number] } : {}),
    q: quiz.questions.map((x, i) => {
      const row: Row = [x.q, x.options, scramble(x.answer, x.q, i, x.options.length)];
      const tail = [x.explanation ?? '', x.topic ?? '', x.section ?? '', x.difficulty ?? ''];
      while (tail.length && !tail[tail.length - 1]) tail.pop();
      return [...row, ...tail] as Row;
    }),
  };
  return compressToEncodedURIComponent(JSON.stringify(p));
}

export const shareUrl = (base: string, payload: string) => `${base.replace(/[#/]*$/, '')}/#/s/${payload}`;

export type DecodeResult = { ok: true; quiz: SharedQuiz } | { ok: false };

// Control characters (except tab and new line) and bidi overrides are dropped: they can hide or reorder text.
const CTRL = /[\u0000-\u0008\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;
function str(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(CTRL, '').trim();
  return s.length > max ? null : s;
}
const optStr = (v: unknown, max: number): string | undefined => {
  if (v === undefined || v === null || v === '') return undefined;
  const s = str(v, max);
  if (s === null) throw new Error('bad');
  return s || undefined;
};
const num = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

/** Read a link. Returns a fresh quiz built only from checked fields, or { ok: false }. Never throws. */
export function decodeShare(payload: string): DecodeResult {
  try {
    if (typeof payload !== 'string' || !payload || payload.length > MAX_IN) return { ok: false };
    const json = decompressFromEncodedURIComponent(payload);
    if (!json || json.length > MAX_JSON) return { ok: false };
    const p = JSON.parse(json) as Partial<Payload>;
    if (typeof p !== 'object' || p === null || Array.isArray(p) || p.v !== SHARE_VERSION || !Array.isArray(p.q)) return { ok: false };
    const title = str(p.t, MAX_SHORT);
    if (!title || p.q.length < 1 || p.q.length > MAX_QUESTIONS) return { ok: false };

    const questions: Question[] = p.q.map((row, i) => {
      if (!Array.isArray(row) || row.length < 3) throw new Error('bad');
      const q = str(row[0], MAX_TEXT);
      const opts = row[1];
      if (!q || !Array.isArray(opts) || opts.length < 2 || opts.length > 6) throw new Error('bad');
      const options = opts.map(o => {
        const s = str(o, MAX_TEXT);
        if (s === null) throw new Error('bad');
        return s;
      });
      if (!Number.isInteger(row[2]) || (row[2] as number) < -1 || (row[2] as number) >= options.length) throw new Error('bad');
      const answer = unscramble(row[2] as number, row[0] as string, i, options.length);
      const explanation = optStr(row[3], MAX_TEXT);
      const topic = optStr(row[4], MAX_SHORT);
      const section = optStr(row[5], MAX_SHORT);
      const difficulty = optStr(row[6], MAX_SHORT);
      return {
        n: i + 1,
        q,
        options,
        answer,
        type: 'mcq',
        ...(explanation ? { explanation } : {}),
        ...(topic ? { topic } : {}),
        ...(section ? { section } : {}),
        ...(difficulty ? { difficulty } : {}),
      };
    });

    const topics = Array.isArray(p.tp) ? p.tp.slice(0, 20).map(x => str(x, MAX_SHORT)).filter((x): x is string => !!x) : undefined;
    const marking: Marking | undefined =
      Array.isArray(p.m) && num(p.m[0], 0.01, 100) && num(p.m[1], 0, 100) ? { correct: p.m[0], wrong: p.m[1] } : undefined;
    const subtitle = optStr(p.st, MAX_SHORT);
    const subject = optStr(p.s, MAX_SHORT);
    const level = optStr(p.l, MAX_SHORT);
    const exam = optStr(p.e, MAX_SHORT);
    const quiz: SharedQuiz = {
      schema: 1,
      title,
      ...(subtitle ? { subtitle } : {}),
      ...(subject ? { subject } : {}),
      ...(topics?.length ? { topics } : {}),
      ...(level ? { level } : {}),
      ...(exam ? { exam } : {}),
      ...(num(p.tl, 1, 86_400) ? { time_limit: Math.round(p.tl as number) } : {}),
      ...(marking ? { marking } : {}),
      source: 'shared',
      questions,
    };
    return { ok: true, quiz };
  } catch {
    return { ok: false };
  }
}

/** Whether the friend's Mashq will open this link. A cut-off question or a very long text fails the checks above: send a file. */
export const linkWorks = (payload: string) => decodeShare(payload).ok;

export type ShareHow = 'link+qr' | 'link' | 'file';
/** What to offer for a link of this length. */
export const shareHow = (urlLength: number): ShareHow => (urlLength <= QR_MAX ? 'link+qr' : urlLength <= LINK_MAX ? 'link' : 'file');
