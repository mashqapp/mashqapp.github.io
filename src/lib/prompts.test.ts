import { describe, expect, it } from 'vitest';
import { EXAMS, streamTotal } from './exams';
import type { Mistake } from './mistakes';
import { parseQuestions } from './parse';
import { buildMockParts, buildPracticeParts, DEFAULT_PROMPT_OPTIONS, doubleCheckPrompt, splitCount, weakTopicsPrompt } from './prompts';

describe('splitCount', () => {
  it('keeps small sets in one part and splits evenly', () => {
    expect(splitCount(20)).toEqual([20]);
    expect(splitCount(25)).toEqual([25]);
    expect(splitCount(30)).toEqual([15, 15]);
    expect(splitCount(50)).toEqual([25, 25]);
    expect(splitCount(81)).toEqual([21, 20, 20, 20]);
    expect(splitCount(100)).toEqual([25, 25, 25, 25]);
  });
});

describe('practice prompts', () => {
  it('one part for 20 questions, with the user request and exclusions', () => {
    const parts = buildPracticeParts({ ...DEFAULT_PROMPT_OPTIONS, request: 'Complex numbers', exclude: 'De Moivre' });
    expect(parts).toHaveLength(1);
    expect(parts[0].text).toContain('Write 20 multiple-choice questions, numbered Q1 to Q20.');
    expect(parts[0].text).toContain('Request: Complex numbers');
    expect(parts[0].text).toContain('Do not include: De Moivre');
    expect(parts[0].text).toContain('Title:');
    expect(parts[0].text).not.toContain('Explanation:');
  });

  it('50 questions become two numbered parts', () => {
    const parts = buildPracticeParts({ ...DEFAULT_PROMPT_OPTIONS, count: 50 });
    expect(parts.map(p => [p.from, p.to])).toEqual([
      [1, 25],
      [26, 50],
    ]);
    expect(parts[1].text).toContain('Write questions Q26 to Q50');
  });

  it('options, explanations, notation and language change the rules', () => {
    const [p] = buildPracticeParts({ ...DEFAULT_PROMPT_OPTIONS, options: 5, explanations: 'detailed', notation: 'off', language: 'ur', exam: 'ecat' }, 'UET ECAT');
    expect(p.text).toContain('Exactly 5 options per question, labelled A) to E)');
    expect(p.text).toContain('E) {option}');
    expect(p.text).toContain('Explanation: {a short worked explanation');
    expect(p.text).toContain('Do not use LaTeX');
    expect(p.text).toContain('Urdu script');
    expect(p.text).toContain('Style: match the UET ECAT');
  });
});

describe('mock prompts', () => {
  it('every exam stream adds up to its total, numbered without gaps', () => {
    for (const exam of EXAMS)
      for (const stream of exam.streams) {
        const parts = buildMockParts(exam, stream, DEFAULT_PROMPT_OPTIONS);
        expect(parts.at(-1)!.to, `${exam.id}/${stream.id}`).toBe(streamTotal(stream));
        parts.forEach((p, i) => {
          expect(p.to - p.from + 1).toBeLessThanOrEqual(25);
          if (i) expect(p.from).toBe(parts[i - 1].to + 1);
        });
      }
  });

  it("an AI's replies to the parts read back as one paper with sections", () => {
    const exam = EXAMS.find(e => e.id === 'giki')!;
    const parts = buildMockParts(exam, exam.streams[0], DEFAULT_PROMPT_OPTIONS);
    // Simulate an AI answering every part, with chatter between replies.
    const replies = parts
      .map(
        p =>
          `Here is part ${p.part}:\n\`\`\`\nSection: ${p.subject}\n\n` +
          Array.from({ length: p.to - p.from + 1 }, (_, k) => `Q${p.from + k}. ${p.subject} question ${p.from + k}?\nA) one\nB) two\nC) three\nD) four\nAnswer: C`).join('\n\n') +
          '\n```\nLet me know if you need more!',
      )
      .join('\n\n');
    const r = parseQuestions(replies, { expected: streamTotal(exam.streams[0]) });
    expect(r.quiz.questions).toHaveLength(80);
    expect(r.issues.filter(i => i.level !== 'minor')).toEqual([]);
    expect(r.quiz.questions[0].section).toBe('Mathematics');
    expect(r.quiz.questions[79].section).toBe('English');
    expect(r.quiz.questions.every(q => q.answer === 2)).toBe(true);
  });
});

describe('double-check prompt', () => {
  it('lists every question with its answer', () => {
    const r = parseQuestions('Q1. A?\nA) 1\nB) 2\nC) 3\nD) 4\nAnswer: B\n\nQ2. B?\nA) x\nB) y\nC) z\nD) w\nAnswer: D');
    const text = doubleCheckPrompt(r.quiz.questions);
    expect(text).toContain('Q1. A?');
    expect(text).toContain('Answer: B');
    expect(text).toContain('Answer: D');
    expect(text).toContain('All answers are correct');
  });
});

describe('weak topics prompt', () => {
  const m = (i: number, p: Partial<Mistake> = {}): Mistake => ({
    ref: { quiz: 'z', q: i }, question: { n: i, q: `Question ${i}?`, options: ['a', 'b', 'c', 'd'], answer: 2, type: 'mcq' }, quizTitle: 'z', subject: 'Physics', topic: 'Waves', times: 1, choice: 1, step: 0, due: '2026-12-02', ...p,
  });
  it('counts topics, quotes the most missed first and says how many are left out', () => {
    const text = weakTopicsPrompt([...Array.from({ length: 14 }, (_, i) => m(i)), m(20, { topic: 'Optics', times: 3, choice: null })]);
    expect(text).toContain('- Physics: Waves: 14\n- Physics: Optics: 1');
    expect(text).toContain('Here are 12 of my 15 mistakes');
    expect(text).toContain('1. Question 20?');
    expect(text).toContain('My answer: skipped\nCorrect answer: C\nTimes wrong: 3');
    expect(weakTopicsPrompt([])).toBe('');
  });
});
