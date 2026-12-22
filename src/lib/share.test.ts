import { describe, expect, it } from 'vitest';
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { decodeShare, encodeShare, LINK_MAX, linkWorks, QR_MAX, scramble, shareHow, shareUrl, unscramble } from './share';
import { backupDue, shareDue } from './nudges';
import type { Question } from './types';

const qs = (n: number, expl = false): Question[] =>
  Array.from({ length: n }, (_, i) => ({
    n: i + 1,
    q: `If $z = ${i} + 2i$, what is the modulus of $z$ for question number ${i + 1}?`,
    options: [`$\\sqrt{${i * i + 4}}$`, `${i + 2}`, `${i}`, `$2$`],
    answer: i % 4,
    type: 'mcq' as const,
    ...(expl ? { explanation: `Modulus is the square root of the sum of squares, so the answer is option ${'ABCD'[i % 4]}.` } : {}),
  }));
const base = 'https://mashqapp.github.io/';

describe('share links', () => {
  it('round-trips a quiz, answers included', () => {
    const quiz = { title: 'Complex numbers', subject: 'Maths', topics: ['Modulus'], time_limit: 600, marking: { correct: 4, wrong: 1 }, questions: qs(5, true) };
    const r = decodeShare(encodeShare(quiz));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.quiz).toMatchObject({ title: 'Complex numbers', subject: 'Maths', topics: ['Modulus'], time_limit: 600, marking: { correct: 4, wrong: 1 }, source: 'shared' });
    expect(r.quiz.questions).toEqual(quiz.questions);
  });

  it('scrambles answers so they can’t be read off the decoded link', () => {
    const questions = qs(40);
    const raw = JSON.parse(decompressFromEncodedURIComponent(encodeShare({ title: 'T', questions })));
    const stored = raw.q.map((r: unknown[]) => r[2]);
    expect(stored).not.toEqual(questions.map(q => q.answer));
    for (let i = 0; i < 4; i++) expect(unscramble(scramble(i, 'x', 3, 4), 'x', 3, 4)).toBe(i);
    expect(unscramble(scramble(null, 'x', 0, 4), 'x', 0, 4)).toBe(null);
  });

  it('sends nothing private: no notes, images, ids or unknown fields', () => {
    const q = { ...qs(1)[0], image: 'https://tracker.example/pixel.gif', extra: { secret: 1 } };
    const json = decompressFromEncodedURIComponent(encodeShare({ title: 'T', note: 'my note', questions: [q], extra: { x: 1 } } as never));
    expect(json).not.toMatch(/tracker|my note|secret|"x"/);
  });

  it('knows when a quiz can’t travel in a link, so a file is offered', () => {
    expect(linkWorks(encodeShare({ title: 'T', questions: qs(3) }))).toBe(true);
    expect(linkWorks(encodeShare({ title: 'T', questions: [qs(1)[0], { ...qs(1)[0], n: 2, options: ['only one'], answer: null }] }))).toBe(false);
  });

  it('measured lengths decide link, QR or file', () => {
    const len = (n: number, expl = false) => shareUrl(base, encodeShare({ title: 'Practice set', questions: qs(n, expl) })).length;
    // Recorded in docs/DATA.md. Fail loudly if compression or the payload changes a lot.
    const sizes = { q10: len(10), q30: len(30), q100: len(100), q30expl: len(30, true) };
    expect(sizes.q10).toBeLessThan(QR_MAX);
    expect(sizes.q30).toBeLessThan(LINK_MAX);
    expect(shareHow(sizes.q10)).toBe('link+qr');
    expect(shareHow(LINK_MAX + 1)).toBe('file');
    expect(shareHow(QR_MAX + 1)).toBe('link');
    console.log('share link lengths', sizes);
  });
});

describe('a hostile link is harmless', () => {
  const enc = (p: unknown) => compressToEncodedURIComponent(JSON.stringify(p));

  it('refuses junk, wrong versions and broken shapes without throwing', () => {
    for (const p of ['', 'not-lz', '%%%', 'A'.repeat(300_000), enc(null), enc([]), enc({ v: 2, t: 'x', q: [] }), enc({ v: 1, t: 'x', q: [] }), enc({ v: 1, t: 'x', q: [['q', ['a'], 0]] }), enc({ v: 1, t: 'x', q: [['q', ['a', 'b'], 7]] }), enc({ v: 1, t: 5, q: [['q', ['a', 'b'], 0]] }), enc({ v: 1, t: 'x', q: [['q', ['a', { toString: 1 }], 0]] })])
      expect(decodeShare(p)).toEqual({ ok: false });
  });

  it('keeps only checked fields; HTML stays text; prototype keys do nothing', () => {
    const p = JSON.parse(
      JSON.stringify({ v: 1, t: '<img src=x onerror=alert(1)>', e: 'nust\u202Eevil', tl: 1e12, m: [1, -5], q: [['<script>alert(1)</script>', ['<b>a</b>', 'b'], 0, null, null]], image: 'javascript:alert(1)' }),
    );
    p.__proto__ = { polluted: true };
    const r = decodeShare(compressToEncodedURIComponent(JSON.stringify(p).replace('"image"', '"__proto__":{"polluted":true},"image"')));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.quiz.title).toBe('<img src=x onerror=alert(1)>'); // shown as text: <Rich> escapes it
    expect(r.quiz.exam).toBe('nustevil');
    expect(r.quiz.time_limit).toBeUndefined();
    expect(r.quiz.marking).toBeUndefined();
    expect(Object.keys(r.quiz).sort()).toEqual(['exam', 'questions', 'schema', 'source', 'title']);
    expect(Object.keys(r.quiz.questions[0]).sort()).toEqual(['answer', 'n', 'options', 'q', 'type']);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('refuses a link that would unpack to something enormous', () => {
    const many = { v: 1, t: 'x', q: Array.from({ length: 501 }, () => ['q', ['a', 'b'], 0]) };
    expect(decodeShare(enc(many))).toEqual({ ok: false });
    expect(decodeShare(enc({ v: 1, t: 'x', q: [['q'.repeat(7000), ['a', 'b'], 0]] }))).toEqual({ ok: false });
  });
});

describe('reminders', () => {
  it('backup every 10 finished tests, share once after the 3rd', () => {
    expect(backupDue(9, {})).toBe(false);
    expect(backupDue(10, {})).toBe(true);
    expect(backupDue(19, { backupAt: 10 })).toBe(false);
    expect(backupDue(20, { backupAt: 10 })).toBe(true);
    expect(shareDue(2, {})).toBe(false);
    expect(shareDue(3, {})).toBe(true);
    expect(shareDue(8, { shareShown: true })).toBe(false);
  });
});
