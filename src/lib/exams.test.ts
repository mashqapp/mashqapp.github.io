import { describe, expect, it } from 'vitest';
import { en } from '../strings/en';
import { EXAMS, streamTotal } from './exams';

describe('exam patterns', () => {
  it('add up to the total on the official page', () => {
    const totals: Record<string, number> = { 'nust-net': 200, ecat: 100, mdcat: 180, pieas: 100 };
    for (const [id, n] of Object.entries(totals)) for (const s of EXAMS.find(e => e.id === id)!.streams) expect(streamTotal(s), `${id}/${s.id}`).toBe(n);
  });
  it('name an official source and the day it was read, or say what is not confirmed', () => {
    for (const e of EXAMS) {
      expect(new URL(e.source).hostname.endsWith(new URL(e.official).hostname.split('.').slice(-3).join('.')), e.id).toBe(true);
      expect(e.checked).toMatch(/^20\d\d-\d\d-\d\d$/);
      expect(!!en.ask.unconfirmed[e.id], e.id).toBe(!!e.unconfirmed);
    }
  });
  it('keep the ids that saved choices point at', () => {
    expect(EXAMS.map(e => e.streams[0].id)).toEqual(['engineering', 'chemistry', 'main', 'computing', 'main', 'main']);
  });
});
