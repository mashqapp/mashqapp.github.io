import { describe, expect, it } from 'vitest';
import { aggregate, aggregateWithMock, entryPercent, type Formula, FORMULAS, formulaById, isConfirmed, NO_MARKS, percentsFor, readMarks } from './aggregate';
import { EXAMS } from './exams';

const route = (id: string, r: string) => (formulaById(id) as Formula).routes.find(x => x.id === r)!;
const out = (n: number | null) => n && Math.round(n * 100) / 100;

describe('formulas', () => {
  it('cover every exam once, each with an official https source and a date', () => {
    expect(FORMULAS.map(f => f.id).sort()).toEqual(EXAMS.map(e => e.id).sort());
    for (const f of FORMULAS) {
      expect(f.source).toMatch(/^https:\/\/([\w-]+\.)*(nust|uet|nu|giki|pieas)\.edu\.pk\/|^https:\/\/pmdc\.pk\//);
      expect(f.checked).toMatch(/^\d{4}-\d\d-\d\d$/);
    }
  });
  it('have weights that add up to 100 and use each mark once', () => {
    for (const f of FORMULAS.filter(isConfirmed))
      for (const r of f.routes) {
        expect(r.parts.reduce((n, x) => n + x.weight, 0), f.id + ' ' + r.id).toBe(100);
        expect(new Set(r.parts.map(x => x.key)).size).toBe(r.parts.length);
      }
  });
  it('give the right answer on worked examples', () => {
    const m = { test: 70, hssc: 90, hssc1: 88, ssc: 95, olevel: 80 };
    expect(out(aggregate(route('nust-net', 'fsc'), m))).toBe(75.5); // 52.5 + 13.5 + 9.5
    expect(out(aggregate(route('nust-net', 'alevel'), m))).toBe(72.5); // 52.5 + 20
    expect(out(aggregate(route('mdcat', 'fsc'), m))).toBe(80.5); // 35 + 36 + 9.5
    expect(out(aggregate(route('fast', 'engineering'), m))).toBe(84.25); // 23.1 + 45 + 16.15
    expect(out(aggregate(route('giki', 'fsc'), m))).toBe(73.75); // 59.5 + 14.25
    expect(out(aggregate(route('pieas', 'fsc'), m))).toBe(78.25); // 42 + 22 + 14.25
  });
  it('wait until every part is there', () => expect(aggregate(route('mdcat', 'fsc'), { test: 70, hssc: 90 })).toBeNull());
});

describe('marks typed in', () => {
  it('become a percentage, or say what is wrong', () => {
    expect(entryPercent({ got: '990', of: '1100' })).toBe(90);
    expect(entryPercent({ got: ' 85.5 ', of: '100' })).toBe(85.5);
    expect(entryPercent({ got: '85', of: '' })).toBe('empty');
    expect(entryPercent(undefined)).toBe('empty');
    expect(entryPercent({ got: '1200', of: '1100' })).toBe('over');
    expect(entryPercent({ got: 'abc', of: '1100' })).toBe('number');
    expect(entryPercent({ got: '0', of: '0' })).toBe('number');
    expect(entryPercent({ got: '92', of: '' }, true)).toBe(92);
  });
  it('are read safely from any saved shape', () => {
    expect(readMarks(null)).toEqual(NO_MARKS);
    expect(readMarks({ marks: { ssc: { got: 900 } }, tests: 'x', routes: { fast: 3 } })).toEqual({ marks: { ssc: { got: '900', of: '' } }, tests: {}, routes: {} });
  });
});

describe('a mock as the test score', () => {
  const m = readMarks({ marks: { ssc: { got: '950', of: '1000' }, hssc: { got: '900', of: '1000' } }, tests: { 'nust-net': { got: '10', of: '200' } } });
  it('uses the mock, not the typed test marks', () => {
    expect(percentsFor(formulaById('nust-net') as Formula, m).test).toBe(5);
    expect(aggregateWithMock('nust-net', m, 70)).toBeCloseTo(75.5);
  });
  it('treats a negative score as 0', () => expect(aggregateWithMock('nust-net', m, -8)).toBeCloseTo(23));
  it('asks for marks when they are missing, and stays quiet where it cannot know', () => {
    expect(aggregateWithMock('nust-net', NO_MARKS, 70)).toBe('marks');
    expect(aggregateWithMock('pieas', m, 70)).toBeNull();
    expect(aggregateWithMock('ecat', m, 70)).toBeNull();
    expect(aggregateWithMock(undefined, m, 70)).toBeNull();
  });
});
