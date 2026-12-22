import { describe, expect, it } from 'vitest';
import { tests } from 'virtual:library';
import { parseQuestions } from './parse';
import { quizFromLibrary } from './readyMade';

describe('ready-made tests', () => {
  it('lists the tests, and only from collections meant to be public', () => {
    expect(tests.length).toBeGreaterThan(0);
    expect([...new Set(tests.map(x => x.collection))]).toEqual(['Mashq Tests']);
  });

  for (const item of tests)
    it(`${item.subject}, ${item.title}: every question can be marked`, async () => {
      const text = (await item.load()).default;
      const { quiz, issues } = parseQuestions(text);
      expect(issues).toEqual([]);
      expect(quiz.questions).toHaveLength(item.count);
      expect(quiz.questions.filter(q => q.answer === null || q.options.length < 2)).toEqual([]);
      if (item.sections.length) expect(item.sections.reduce((sum, s) => sum + s.count, 0)).toBe(item.count);
    });

  it('makes a quiz from the whole test or one part, with a steady id', async () => {
    const item = tests.find(x => x.sections.length)!;
    const text = (await item.load()).default;
    const whole = quizFromLibrary(text, null, 'now');
    expect([whole.title, whole.questions.length]).toEqual([item.title, item.count]);
    const last = item.sections[item.sections.length - 1];
    const part = quizFromLibrary(text, last.name, 'now');
    expect([part.title, part.subtitle, part.questions.length]).toEqual([last.name, item.title, last.count]);
    expect(part.questions.map(q => q.n)).toEqual(part.questions.map((_, i) => i + 1));
    expect(part.id).not.toBe(whole.id);
    expect(quizFromLibrary(text, last.name, 'later').id).toBe(part.id);
  });
});
