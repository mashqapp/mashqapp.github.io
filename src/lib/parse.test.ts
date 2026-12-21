import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { parseQuestions } from './parse';

const codes = (r: ReturnType<typeof parseQuestions>) => r.issues.map(i => `${i.level}:${i.code}${i.n ? '@' + i.n : ''}`);

describe('plain text', () => {
  it('reads the standard layout', () => {
    const r = parseQuestions(`Title: Complex Numbers

Q1. What is $i^2$?
A) 1
B) -1
C) i
D) 0
Answer: B

Q2. The conjugate of $3 + 4i$ is:
A) $3 - 4i$
B) $-3 + 4i$
C) $4 + 3i$
D) $-3 - 4i$
Answer: A
Explanation: Change the sign of the imaginary part.`);
    expect(r.format).toBe('text');
    expect(r.quiz.title).toBe('Complex Numbers');
    expect(r.quiz.questions).toHaveLength(2);
    expect(r.quiz.questions[0]).toMatchObject({ q: 'What is $i^2$?', options: ['1', '-1', 'i', '0'], answer: 1 });
    expect(r.quiz.questions[1].explanation).toBe('Change the sign of the imaginary part.');
    expect(r.issues).toEqual([]);
  });

  it('ignores chatter, code fences, bold and bullets; accepts many label styles', () => {
    const r = parseQuestions(`Sure! Here are your MCQs:

\`\`\`
**Q1.** Which is irrational?
- (a) √16
- (b) √7
- (c) 0.5
- (d) 22/7
**Answer:** (b)

1) Speed of light is about
a. 3×10^8 m/s
b. 3×10^6 m/s
c. 300 m/s
d. 3 km/s
Correct answer: a. 3×10^8 m/s
\`\`\`

I hope this helps! Let me know if you want more.`);
    expect(r.quiz.questions).toHaveLength(2);
    expect(r.quiz.questions[0].answer).toBe(1);
    expect(r.quiz.questions[1].answer).toBe(0);
    expect(r.quiz.questions[1].options[0]).toBe('3×10^8 m/s');
    expect(codes(r)).toEqual([]);
  });

  it('reads Aiken format', () => {
    const r = parseQuestions(`What is the capital of France?
A. Berlin
B. Paris
C. Rome
D. Madrid
ANSWER: B

Which planet is largest?
A) Earth
B) Mars
C) Jupiter
D) Venus
ANSWER: C

That's all, good luck!`);
    expect(r.quiz.questions.map(q => [q.q, q.answer])).toEqual([
      ['What is the capital of France?', 1],
      ['Which planet is largest?', 2],
    ]);
    expect(codes(r)).toEqual([]);
  });

  it('drops chatter that directly precedes Q1', () => {
    const r = parseQuestions(`Here are your questions on optics:
Q1. Light travels fastest in
A) glass
B) water
C) vacuum
D) diamond
Answer: C`);
    expect(r.quiz.questions).toHaveLength(1);
    expect(r.quiz.questions[0].q).toBe('Light travels fastest in');
  });

  it('splits options written on one line', () => {
    const r = parseQuestions(`Q1. 2 + 2 = ?
A) 3   B) 4   C) 5   D) 22
Answer: B`);
    expect(r.quiz.questions[0].options).toEqual(['3', '4', '5', '22']);
    expect(r.quiz.questions[0].answer).toBe(1);
  });

  it('uses an answer key at the end', () => {
    const r = parseQuestions(`1. First?
A) x
B) y
C) z
D) w

2. Second?
A) p
B) q
C) r
D) s

Answer Key:
1-C, 2-A`);
    expect(r.quiz.questions.map(q => q.answer)).toEqual([2, 0]);
  });

  it('takes a marked option as the answer', () => {
    const r = parseQuestions(`Q1. Pick one
A) no
B) yes ✅
C) maybe
D) never`);
    expect(r.quiz.questions[0].answer).toBe(1);
    expect(r.quiz.questions[0].options[1]).toBe('yes');
  });

  it('keeps multi-line questions and explanations', () => {
    const r = parseQuestions(`Q1. Read the statements:
1. Statement one
2. Statement two
Which are true?
A) 1 only
B) 2 only
C) both
D) neither
Answer: C
Explanation: Both hold.
Because reasons.`);
    expect(r.quiz.questions).toHaveLength(1);
    expect(r.quiz.questions[0].q).toContain('Statement two');
    expect(r.quiz.questions[0].explanation).toBe('Both hold.\nBecause reasons.');
  });

  it('flags a reply cut off mid-question', () => {
    const r = parseQuestions(`Q1. A?
A) 1
B) 2
C) 3
D) 4
Answer: A

Q2. B?
A) 1
B) 2`);
    expect(codes(r)).toContain('major:cut-off-answer@2');
  });

  it('flags an answer that is not an option, and duplicates', () => {
    const r = parseQuestions(`Q1. Same?
A) 1
B) 2
C) 2
D) 3
Answer: E

Q2. Same?
A) x
B) y
C) z
D) w
Answer: A`);
    expect(codes(r)).toEqual(['major:answer-not-option@1', 'minor:dup-option@1', 'minor:duplicate@2']);
    expect(r.quiz.questions[0].answer).toBeNull();
  });

  it('blocks only when nothing is readable', () => {
    expect(codes(parseQuestions('hello there'))).toEqual(['block:nothing']);
    expect(codes(parseQuestions(''))).toEqual(['block:nothing']);
  });

  it('does not take "3.14 is pi" after options as a new question', () => {
    const r = parseQuestions(`Q1. Pi is about
A) 3.14
B) 2.71
C) 1.41
D) 1.73
Answer: A`);
    expect(r.quiz.questions).toHaveLength(1);
  });
});

describe('JSON', () => {
  it('reads the minimum form', () => {
    const r = parseQuestions(`{"title":"T","questions":[{"q":"What is $i^2$?","options":["1","-1","i","0"],"answer":"B"}]}`);
    expect(r.format).toBe('json');
    expect(r.quiz.questions[0].answer).toBe(1);
  });

  it('fixes single LaTeX backslashes without breaking real escapes', () => {
    const raw = String.raw`{"questions":[{"q":"Find $\frac{1}{2} \times \sqrt{4}$ and $\theta$\nNext line","options":["$\alpha$","$\beta$","$\nu$","$\pi$"],"answer":"A"}]}`;
    const r = parseQuestions(raw);
    const q = r.quiz.questions[0];
    expect(q.q).toBe('Find $\\frac{1}{2} \\times \\sqrt{4}$ and $\\theta$\nNext line');
    expect(q.options).toEqual(['$\\alpha$', '$\\beta$', '$\\nu$', '$\\pi$']);
    expect(r.repairs.map(x => x.code)).toContain('latex-backslashes');
  });

  it('repairs broken JSON and strips chatter', () => {
    const r = parseQuestions(`Here you go:
\`\`\`json
{
  "title": "Broken",
  "questions": [
    {"q": "One?", "options": ["a","b","c","d"], "answer": "c",},
    {"q": "Two?", "options": ["a","b","c","d"] "answer": "(D)"}
  ]
}
\`\`\``);
    expect(r.format).toBe('json');
    expect(r.quiz.questions.map(q => q.answer)).toEqual([2, 3]);
  });

  it('reads sections, options as an object, and keeps unknown fields', () => {
    const r = parseQuestions(JSON.stringify({
      id: 'x', title: 'Paper', subject: 'Maths', total: 2,
      sections: [{ name: 'S1', questions: [{ n: 15, q: 'Q?', options: { A: '1', B: '2', C: '3', D: '4' }, answer: 'B', explanation: null, board_key_wrong: 'C' }] }],
    }));
    const q = r.quiz.questions[0];
    expect(q).toMatchObject({ n: 1, orig_n: 15, section: 'S1', answer: 1, extra: { board_key_wrong: 'C' } });
    expect(r.quiz.subject).toBe('Maths');
    expect(r.quiz.extra).toEqual({ total: 2 });
  });

  it('accepts option objects with a correct flag and a top-level array', () => {
    const r = parseQuestions(JSON.stringify([{ question: 'Q?', choices: [{ text: 'a' }, { text: 'b', correct: true }] }]));
    expect(r.quiz.questions[0]).toMatchObject({ options: ['a', 'b'], answer: 1 });
  });
});

// The user's real files from the original quiz tool must keep importing.
const REAL = 'E:/Claude/Personal/Study/Entry Test/data/Academy Tests/Maths/01 ECAT Real and Complex Number Systems/Questions.json';
describe.runIf(existsSync(REAL))('existing Questions.json', () => {
  it('imports the ECAT paper with all 70 answers', () => {
    const r = parseQuestions(readFileSync(REAL, 'utf8'));
    expect(r.format).toBe('json');
    expect(r.quiz.questions).toHaveLength(70);
    expect(r.quiz.questions.every(q => q.answer !== null && q.options.length === 4)).toBe(true);
    expect(r.issues.filter(i => i.level !== 'minor')).toEqual([]);
  });
});
