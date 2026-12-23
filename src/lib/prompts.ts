// Prompts Mashq writes for the user to paste back into their AI. See docs/PROMPT.md.
import type { Mistake } from './mistakes';
import type { Attempt, Issue, Question, Quiz } from './types';

const L = (i: number) => 'ABCDEF'[i] ?? '?';

const FORMAT_RULES = `Format: plain text only, inside one code block, nothing before or after it. Use exactly this layout for each question, with a blank line between questions:

Q1. {question}
A) {option}
B) {option}
C) {option}
D) {option}
Answer: {letter}

Write maths with LaTeX between single dollar signs, e.g. $x^2$. Do not double the backslashes.`;

export function questionAsText(q: Question, n = q.n): string {
  const lines = [`Q${n}. ${q.q}`, ...q.options.map((o, i) => `${L(i)}) ${o}`)];
  if (q.answer !== null) lines.push(`Answer: ${L(q.answer)}`);
  if (q.explanation) lines.push(`Explanation: ${q.explanation}`);
  return lines.join('\n');
}

/* ------------------------------------------------------------ prompt builder */

export type Difficulty = 'mixed' | 'easy' | 'medium' | 'hard' | 'exam';
export type Explanations = 'off' | 'line' | 'detailed';
export type Notation = 'auto' | 'on' | 'off';
export type Language = 'en' | 'ur' | 'both';

export interface PromptOptions {
  request: string;
  exclude: string;
  count: number;
  difficulty: Difficulty;
  /** 'general' or an exam id from exams.ts */
  exam: string;
  explanations: Explanations;
  options: 4 | 5;
  notation: Notation;
  language: Language;
}

export const DEFAULT_PROMPT_OPTIONS: PromptOptions = {
  request: '',
  exclude: '',
  count: 20,
  difficulty: 'mixed',
  exam: 'general',
  explanations: 'off',
  options: 4,
  notation: 'auto',
  language: 'en',
};

/** Free AIs often stop around 25–30 questions; larger requests are split into parts of at most this many. */
export const PART_SIZE = 25;

export interface PromptPart {
  /** 1-based */
  part: number;
  of: number;
  from: number;
  to: number;
  subject?: string;
  text: string;
}

/** Split n into the fewest chunks of at most `size`, as even as possible (50 → 25+25, 30 → 15+15). */
export function splitCount(n: number, size = PART_SIZE): number[] {
  const parts = Math.max(1, Math.ceil(n / size));
  const base = Math.floor(n / parts);
  return Array.from({ length: parts }, (_, i) => base + (i < n % parts ? 1 : 0));
}

const DIFFICULTY: Record<Difficulty, string> = {
  mixed: 'Mixed: about 30% easy, 50% medium, 20% hard.',
  easy: 'Easy: direct recall and one-step questions.',
  medium: 'Medium: two-step reasoning, typical textbook exercises.',
  hard: 'Hard: multi-step problems that test deep understanding.',
  exam: 'Exam level: match real past papers in difficulty and style.',
};

function rulesBlock(o: Pick<PromptOptions, 'options' | 'notation' | 'language' | 'explanations'>): string {
  const last = 'ABCDEF'[o.options - 1];
  const optLines = 'ABCDEF'
    .slice(0, o.options)
    .split('')
    .map(l => `${l}) {option}`)
    .join('\n');
  const rules = [
    `- Exactly ${o.options} options per question, labelled A) to ${last}).`,
    '- Exactly one correct option. Check each answer before writing it.',
    '- No "all of the above" or "none of the above".',
    `- Spread the correct letter evenly across A to ${last}.`,
    '- Every question must make sense on its own (no "the passage above" unless the passage is included).',
  ];
  if (o.notation === 'on') rules.push('- Write all maths and formulas in LaTeX between single dollar signs, e.g. $x^2$, $\\frac{a}{b}$. Do not double the backslashes.');
  else if (o.notation === 'auto') rules.push('- If a question needs maths or a formula, write it in LaTeX between single dollar signs, e.g. $x^2$. Do not double the backslashes.');
  else rules.push('- Write maths in plain text (x^2, sqrt(x), a/b). Do not use LaTeX or dollar signs.');
  if (o.language === 'ur') rules.push('- Write every question and option in Urdu (Urdu script). Keep the labels Q1., A) to ' + last + ') and the "Answer:" line in English letters. Keep maths in LaTeX.');
  if (o.language === 'both') rules.push('- Write each question in English, then its Urdu translation (Urdu script) on the next line. Options in English. Keep the labels and "Answer:" line in English.');

  const explLine =
    o.explanations === 'line' ? '\nExplanation: {one short line}' : o.explanations === 'detailed' ? '\nExplanation: {a short worked explanation, 2 to 4 lines}' : '';

  return `Rules:
${rules.join('\n')}

Format: plain text only, inside one code block, nothing before or after it. Use exactly this layout, with a blank line between questions:

Q{number}. {question}
${optLines}
Answer: {letter}${explLine}`;
}

function examLine(examPrompt: string | undefined): string {
  return examPrompt ? `\nStyle: match the ${examPrompt}: its syllabus, difficulty and the way it phrases questions.` : '';
}

/** Prompts for a practice set; split into parts when large. examPrompt is the exam's promptName, if any. */
export function buildPracticeParts(o: PromptOptions, examPrompt?: string): PromptPart[] {
  const request = o.request.trim() || 'a mix of topics at entry-test level';
  const sizes = splitCount(Math.max(1, o.count));
  let from = 1;
  return sizes.map((size, i) => {
    const to = from + size - 1;
    const multi = sizes.length > 1;
    const head = multi
      ? `This is part ${i + 1} of ${sizes.length} of a ${o.count}-question set. Write questions Q${from} to Q${to} (${size} questions).${i > 0 ? ' Cover different sub-topics from the earlier parts in this chat; do not repeat questions.' : ''}`
      : `Write ${size} multiple-choice questions, numbered Q1 to Q${to}.`;
    const text = `${head}

Request: ${request}${o.exclude.trim() ? `\nDo not include: ${o.exclude.trim()}` : ''}${examLine(examPrompt)}
Difficulty: ${DIFFICULTY[o.difficulty]}

${rulesBlock(o)}${i === 0 ? '\n\nStart the code block with a line "Title: {a short title for this set}".' : ''}`;
    const part = { part: i + 1, of: sizes.length, from, to, text };
    from = to + 1;
    return part;
  });
}

/** Prompts for a full mock paper: each subject in parts of at most PART_SIZE, numbered across the whole paper. */
export function buildMockParts(
  exam: { promptName: string; name: string },
  stream: { name: string; sections: { subject: string; count: number }[] },
  o: Pick<PromptOptions, 'difficulty' | 'explanations' | 'options' | 'notation' | 'language' | 'exclude'>,
): PromptPart[] {
  const plan: { subject: string; size: number; subjectTotal: number; k: number; of: number }[] = [];
  for (const s of stream.sections) {
    const sizes = splitCount(s.count);
    sizes.forEach((size, k) => plan.push({ subject: s.subject, size, subjectTotal: s.count, k: k + 1, of: sizes.length }));
  }
  const total = plan.reduce((n, p) => n + p.size, 0);
  let from = 1;
  return plan.map((p, i) => {
    const to = from + p.size - 1;
    const text = `This is part ${i + 1} of ${plan.length} of a full ${total}-question mock paper in the style of the ${exam.promptName}${stream.sections.length > 1 ? ` (${stream.name})` : ''}.
Write ${p.size} ${p.subject} questions, numbered Q${from} to Q${to}.${p.of > 1 ? ` This is ${p.subject} part ${p.k} of ${p.of} (${p.subjectTotal} ${p.subject} questions in total); cover different sub-topics from the other ${p.subject} parts in this chat and do not repeat questions.` : ` Spread them across the whole ${p.subject} syllabus of this test.`}${o.exclude.trim() ? `\nDo not include: ${o.exclude.trim()}` : ''}
Difficulty: ${DIFFICULTY[o.difficulty === 'mixed' ? 'exam' : o.difficulty]}

${rulesBlock(o)}

Start the code block with a line "Section: ${p.subject}".`;
    const part = { part: i + 1, of: plan.length, from, to, subject: p.subject, text };
    from = to + 1;
    return part;
  });
}

/** Links that open a new chat with the prompt filled in. Only for sites that support a prompt in the link. */
export const openInChatGPT = (text: string) => `https://chatgpt.com/?q=${encodeURIComponent(text)}`;
export const openInClaude = (text: string) => `https://claude.ai/new?q=${encodeURIComponent(text)}`;

/** "Ask AI to double-check answers": AI answer keys are often wrong; this catches it before the test. */
export function doubleCheckPrompt(questions: Question[]): string {
  return `Here are multiple-choice questions with answer keys. Check every answer carefully, solving each question yourself.

Reply with ONLY the questions that have a problem: a wrong answer, more than one correct option, no correct option, or a mistake in the question. Resend each of those questions in full, keeping its number, with the corrected "Answer:" line and an "Explanation:" line saying what was wrong.

Format: plain text only, inside one code block, the same layout as below. If every answer is correct, reply only: All answers are correct.

${questions.map(q => questionAsText(q)).join('\n\n')}`;
}

/** "Copy issue for AI" on the import screen. */
export function fixIssuesPrompt(issues: Issue[], questions: Question[], pasted: string): string {
  const cut = issues.find(i => i.code === 'cut-off' || i.code === 'cut-off-answer');
  const affected = [...new Set(issues.filter(i => i.n && i.level !== 'minor' && i.code !== 'cut-off' && i.code !== 'cut-off-answer').map(i => i.n!))];
  const parts: string[] = [];

  if (issues.some(i => i.level === 'block')) {
    return `I asked you for multiple-choice questions, but your reply couldn't be read as questions.

Please resend all of them. ${FORMAT_RULES}

Here is the start of what I received:
"""
${pasted.slice(0, 1500)}
"""`;
  }

  if (affected.length) {
    parts.push(`Some of the multiple-choice questions you wrote have problems:

${issues
  .filter(i => i.n && affected.includes(i.n))
  .map(i => `- Q${i.n}: ${i.msg}`)
  .join('\n')}

Resend only these questions, fixed, keeping their numbers. Each must have exactly one correct option and an "Answer:" line.

${affected.map(n => questionAsText(questions[n - 1])).join('\n\n')}`);
  }
  if (cut) {
    const from = cut.n ?? questions.length;
    parts.push(`Your reply was cut off at Q${from}. Continue from Q${from} with the same topic, difficulty and settings, until the full number I asked for is reached.`);
  }
  if (issues.some(i => i.code === 'no-answers-at-all')) {
    parts.push('None of the questions had answers. Resend them with an "Answer: {letter}" line after each question\'s options.');
  }
  if (issues.some(i => i.code === 'fewer-than-asked') && !cut) {
    parts.push(`You wrote ${questions.length} questions, fewer than I asked for. Write the rest, continuing the numbering from Q${questions.length + 1}.`);
  }
  if (!parts.length) parts.push('Please check these questions and resend any that have mistakes.');
  return parts.join('\n\n') + '\n\n' + FORMAT_RULES;
}

/** Mistakes quoted in full; more would push the request out of a free AI's reach. */
const EXAMPLES = 12;

/** "Explain my weak topics" on the mistakes page: which topics go wrong most, with real mistakes as evidence. */
export function weakTopicsPrompt(bank: Mistake[]): string {
  if (!bank.length) return '';
  const counts = new Map<string, number>();
  for (const m of bank) {
    const name = [m.subject, m.topic].filter(Boolean).join(': ') || 'Not labelled';
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const topics = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const shown = [...bank].sort((a, b) => b.times - a.times).slice(0, EXAMPLES);
  const rows = shown.map((m, i) =>
    [
      `${i + 1}. ${m.question.q}`,
      ...m.question.options.map((o, k) => `${L(k)}) ${o}`),
      `My answer: ${m.choice === null ? 'skipped' : L(m.choice)}`,
      `Correct answer: ${L(m.question.answer!)}`,
      ...(m.times > 1 ? [`Times wrong: ${m.times}`] : []),
    ].join('\n'),
  );
  return `These are the topics I keep getting wrong in multiple-choice practice, with the number of questions I got wrong:

${topics.map(([name, n]) => `- ${name}: ${n}`).join('\n')}

${shown.length < bank.length ? `Here are ${shown.length} of my ${bank.length} mistakes` : 'Here are my mistakes'}:

${rows.join('\n\n')}

Look for what these mistakes have in common. Then, for each weak idea (at most 5, most important first):
1. Say in one sentence what I am misunderstanding.
2. Explain the idea simply, with one short worked example.
3. Give me one thing to remember in the exam.

If you think a "correct answer" above is wrong, tell me. Keep the whole reply short enough to read in five minutes.`;
}

/** "Copy errors" on the results page. */
export function explainErrorsPrompt(quiz: Quiz, attempt: Attempt, includeSkipped: boolean, similar: number): string {
  const rows: string[] = [];
  for (const qi of attempt.order) {
    const q = quiz.questions[qi];
    if (q.answer === null) continue;
    const a = attempt.answers[qi];
    const choice = a?.choice ?? null;
    if (choice === q.answer) continue;
    if (choice === null && !includeSkipped) continue;
    rows.push(
      [
        `Q${q.n}. ${q.q}`,
        ...q.options.map((o, i) => `${L(i)}) ${o}`),
        `My answer: ${choice === null ? 'skipped' : L(choice)}`,
        `Correct answer: ${L(q.answer)}`,
      ].join('\n'),
    );
  }
  if (!rows.length) return '';
  const subject = [quiz.subject, quiz.title].filter(Boolean).join(' — ');
  return `I took a multiple-choice test${subject ? ` (${subject})` : ''} and got these wrong. For each one, explain simply why the correct answer is right${includeSkipped ? '' : ' and why my answer is wrong'}, and the concept I should revise. Keep each explanation short.

${rows.join('\n\n')}${
    similar > 0
      ? `

Then write ${similar} new practice questions on the same concepts, harder ones last.
${FORMAT_RULES}`
      : ''
  }`;
}
