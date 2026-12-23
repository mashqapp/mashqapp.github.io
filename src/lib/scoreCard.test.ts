import { describe, expect, it } from 'vitest';
import { wrapText } from './scoreCard';

const fits = (n: number) => (s: string) => [...s].length <= n;

describe('title on the score card', () => {
  it('wraps between words and keeps short titles whole', () => {
    expect(wrapText('NUST NET mock', fits(20), 2)).toEqual(['NUST NET mock']);
    expect(wrapText('Number Systems and Complex Numbers', fits(18), 2)).toEqual(['Number Systems and', 'Complex Numbers']);
  });
  it('ends a long title in … without passing the edge', () => {
    const lines = wrapText('one two three four five six seven', fits(9), 2);
    expect(lines).toEqual(['one two', 'three…']);
    expect(lines.every(l => l.length <= 9)).toBe(true);
  });
  it('breaks a word that is longer than a line', () => {
    expect(wrapText('abcdefghij', fits(4), 5)).toEqual(['abcd', 'efgh', 'ij']);
  });
});
