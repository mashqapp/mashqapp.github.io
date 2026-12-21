import { describe, expect, it } from 'vitest';
import { groupQuizzes, searchQuizzes } from './library';
import type { Quiz } from './types';

const quiz = (id: string, p: Partial<Quiz> = {}): Quiz => ({ id, schema: 1, title: id, questions: [], created: '', updated: '', ...p });
const ids = (qs: Quiz[]) => qs.map(q => q.id);

const all = [
  quiz('Vectors drill', { subject: 'Physics', topics: ['Motion'] }),
  quiz('Mock paper', { exam: 'nust-net', questions: [{ n: 1, q: 'x', options: [], answer: null, type: 'mcq', section: 'English' }] }),
  quiz('Random facts'),
  quiz('Ampère’s law', { subject: 'physics ' }),
  quiz('ECAT Chemistry', { subject: 'Chemistry', exam: 'ecat' }),
];

describe('library search', () => {
  it('finds by title, subject, topic and exam, in any case and word order', () => {
    expect(ids(searchQuizzes(all, 'vectors'))).toEqual(['Vectors drill']);
    expect(ids(searchQuizzes(all, 'PHYSICS'))).toEqual(['Vectors drill', 'Ampère’s law']);
    expect(ids(searchQuizzes(all, 'motion'))).toEqual(['Vectors drill']);
    expect(ids(searchQuizzes(all, 'nust net'))).toEqual(['Mock paper']);
    expect(ids(searchQuizzes(all, 'drill physics'))).toEqual(['Vectors drill']);
    expect(ids(searchQuizzes(all, 'english'))).toEqual(['Mock paper']); // a subject inside a mock
    expect(ids(searchQuizzes(all, 'ampere'))).toEqual(['Ampère’s law']);
  });
  it('an empty query shows everything; no match shows nothing', () => {
    expect(searchQuizzes(all, '  ')).toHaveLength(5);
    expect(searchQuizzes(all, 'biology')).toEqual([]);
  });
});

describe('library groups', () => {
  it('subject first, then exam, then Other at the end; spelling differences in case join up', () => {
    expect(groupQuizzes(all).map(g => [g.name, ids(g.quizzes)])).toEqual([
      ['Physics', ['Vectors drill', 'Ampère’s law']],
      ['NUST NET', ['Mock paper']],
      ['Chemistry', ['ECAT Chemistry']],
      [null, ['Random facts']],
    ]);
  });
  it('one group when nothing is labelled', () => {
    expect(groupQuizzes([quiz('a'), quiz('b')])).toHaveLength(1);
  });
});
