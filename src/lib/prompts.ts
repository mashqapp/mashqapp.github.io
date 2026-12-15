// Prompts Mashq writes for the user to paste back into their AI. See docs/PROMPT.md.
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

/** Starter prompt (v1 of the prompt builder; full toggles come next). */
export function buildPrompt(opts: { request: string; count: number; exclude?: string; explanations: 'off' | 'line' }): string {
  const request = opts.request.trim() || 'a mix of topics at entry-test level';
  return `Write ${opts.count} multiple-choice questions.

Request: ${request}${opts.exclude?.trim() ? `\nDo not include: ${opts.exclude.trim()}` : ''}

Rules:
- Exactly 4 options per question, labelled A) to D).
- Exactly one correct option. Check each answer before writing it.
- No "all of the above" or "none of the above".
- Spread the correct letter across A to D.

${FORMAT_RULES}${opts.explanations === 'line' ? '\nAfter the Answer line, add "Explanation: " and one short line.' : ''}`;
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
