import { describe, expect, it } from 'vitest';
import { readExportText } from '../lib/dataFile';
import { answerTimes, bookView, timeOnAnswer } from '../lib/stats';
import type { Attempt, Quiz } from '../lib/types';
import { nextOpen, onScreen } from './jump';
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

describe('backups', () => {
  const file = (value: unknown) => readExportText(JSON.stringify({ mashq_export: 1, groups: { settings: [{ key: 'appearance', value }] } })).kind;
  it('reads a skin this version doesn’t know, and refuses damage', () => {
    expect(file({ theme: 'dark', skin: 'from-the-future' })).toBe('ok');
    expect(file({ theme: 'dark' })).toBe('ok');
    expect(file({ skin: { x: 1 } })).toBe('damaged');
  });
});
