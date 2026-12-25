import { describe, expect, it } from 'vitest';
import { readExportText } from '../lib/dataFile';
import { answerTimes, bookView, timeOnAnswer } from '../lib/stats';
import type { Attempt, Quiz } from '../lib/types';
import { nextOpen, onScreen } from './jump';
import { inkPath, RING } from './paper/ink';
import { celebration } from '../lib/feel';
import { inFilter, sectionsOf, step } from './nust/nav';

const spots = (tops: number[], done: number[] = []) => tops.map((top, i) => ({ top, open: !done.includes(i) }));

describe('jumping to unanswered questions', () => {
  // Five questions 300 px apart, the third at the top of the screen.
  const page = [-600, -300, 0, 300, 600];
  it('goes down to the next one and up to the skipped one, past answered ones', () => {
    expect(nextOpen(spots(page), 1, null)).toBe(3);
    expect(nextOpen(spots(page, [3]), 1, null)).toBe(4);
    expect(nextOpen(spots(page), -1, null)).toBe(1);
    expect(nextOpen(spots(page, [1]), -1, null)).toBe(0);
  });
  it('finds nothing when there is nothing', () => {
    expect(nextOpen(spots(page, [3, 4]), 1, null)).toBe(null);
    expect(nextOpen(spots(page, [0, 1]), -1, null)).toBe(null);
  });
  it('starts with the first question from the top of the page', () => expect(nextOpen(spots([150, 450]), 1, null)).toBe(0));
  it('keeps moving at the end of the page, where a question can’t reach the top', () => {
    const end = [-300, 200, 400, 600];
    expect(nextOpen(spots(end), 1, 1)).toBe(2);
    expect(nextOpen(spots(end), 1, 2)).toBe(3);
    expect(nextOpen(spots(end), -1, 3)).toBe(2);
  });
  it('gives the keyboard the question on screen', () => {
    expect(onScreen(spots(page))).toBe(2);
    expect(onScreen(spots([-900, -500]))).toBe(1);
  });
});

describe('NUST-like navigation', () => {
  it('moves within the filtered list, even when the current question has left it', () => {
    expect(step([0, 1, 2], 1, 1)).toBe(2);
    expect(step([0, 4, 6], 2, 1)).toBe(4);
    expect(step([0, 4, 6], 5, -1)).toBe(4);
    expect(step([0], 0, 1)).toBe(null);
  });
  it('filters', () => {
    expect(inFilter('unattempted', false, false)).toBe(true);
    expect(inFilter('attempted', false, true)).toBe(false);
    expect(inFilter('review', true, true)).toBe(true);
  });
  it('knows sections in order, and gives up when shuffled', () => {
    const quiz = { questions: ['M', 'M', 'P', 'P'].map(section => ({ section })) } as Quiz;
    expect(sectionsOf(quiz, [0, 1, 2, 3])).toEqual([{ name: 'M', start: 0 }, { name: 'P', start: 2 }]);
    expect(sectionsOf(quiz, [0, 2, 1, 3])).toEqual([]);
  });
});

describe('time per question', () => {
  const at = (a: Attempt, seconds: number) => ({ ...a, seconds });
  const answer = (a: Attempt, qi: number, choice: number): Attempt => ({ ...a, answers: { ...a.answers, [qi]: { choice, at_sec: a.seconds, time_sec: timeOnAnswer(a, qi, a.seconds) } } });
  const start = { order: [0, 1, 2], answers: {}, seconds: 0 } as unknown as Attempt;

  it('one at a time: looking at a question counts for that question, and every second counts once', () => {
    let a = bookView(start, 0);
    a = bookView(at(a, 60), 1); // skipped the first after a minute
    a = answer(at(a, 80), 1, 2);
    a = bookView(at(a, 85), 0);
    a = answer(at(a, 95), 0, 1);
    expect(a.answers[0].time_sec).toBe(70);
    expect(a.answers[1].time_sec).toBe(25);
    expect([...answerTimes(a)]).toEqual([[1, 25], [0, 70]]);
  });
  it('finishing in a scrolling skin doesn’t count the same seconds twice', () => {
    let a = bookView(start, 0);
    a = bookView(at(a, 60), 1);
    a = answer(at(a, 65), 0, 1);
    expect(a.answers[0].time_sec).toBe(65);
  });
  it('the same question again changes nothing', () => {
    const a = bookView(start, 0);
    expect(bookView(at(a, 5), 0).booked_sec).toBe(0);
  });
});

describe('Paper ink', () => {
  const reach = (d: string) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => Math.hypot(+m[1], +m[2]));
  it('is the same after a reload, differs between questions, and covers the bubble', () => {
    expect(inkPath(4, 1)).toBe(inkPath(4, 1));
    expect(new Set(Array.from({ length: 200 }, (_, q) => inkPath(q, 1))).size).toBe(200);
    for (let q = 0; q < 200; q++) {
      const r = reach(inkPath(q, q % 6));
      expect(Math.min(...r)).toBeGreaterThan(RING * 0.85);
      expect(Math.max(...r)).toBeLessThan(RING * 1.15);
    }
  });
});

describe('celebrating a result', () => {
  it('only for a new best or a high score, with enough questions', () => {
    expect(celebration(85, 20, [])).toEqual({ kind: 'high' });
    expect(celebration(79, 20, [])).toBe(null);
    expect(celebration(60, 20, [40, 55])).toEqual({ kind: 'best', was: 55 });
    expect(celebration(90, 20, [95])).toEqual({ kind: 'high' });
    expect(celebration(50, 20, [50])).toBe(null);
    expect(celebration(100, 4, [])).toBe(null);
  });
});

describe('backups', () => {
  it('keeps the Paper mark on an unfinished test, and reads attempts from before it', () => {
    const attempt = { id: 'a', quiz_id: 'q', attempt: 1, mode: 'test', status: 'active', started: '2026-12-26T10:00:00.000Z', seconds: 1, total: 1, order: [0], answers: {} };
    const read = (a: object) => readExportText(JSON.stringify({ mashq_export: 1, groups: { progress: [a] } }));
    const r = read({ ...attempt, paper: true });
    expect(r.kind === 'ok' && r.groups.progress?.[0]).toMatchObject({ paper: true });
    expect(read(attempt).kind).toBe('ok');
    expect(read({ ...attempt, paper: 'yes' }).kind).toBe('damaged');
  });
  const file = (value: unknown) => readExportText(JSON.stringify({ mashq_export: 1, groups: { settings: [{ key: 'appearance', value }] } })).kind;
  it('reads a skin this version doesn’t know, and refuses damage', () => {
    expect(file({ theme: 'dark', skin: 'from-the-future' })).toBe('ok');
    expect(file({ theme: 'dark' })).toBe('ok');
    expect(file({ skin: { x: 1 } })).toBe('damaged');
  });
  it('reads a theme this version doesn’t know, and refuses damage', () => {
    expect(file({ theme: 'dark', look: 'from-the-future', skin: 'default' })).toBe('ok');
    expect(file({ look: 7 })).toBe('damaged');
    expect(file({ look: 'x'.repeat(41) })).toBe('damaged');
  });
});
