// The quiz list on Home: search and grouping. Pure functions, so they can be tested without a browser.
import { examById } from './exams';
import type { Quiz } from './types';

/** The search box only helps once there is something to search through. */
export const SEARCH_FROM = 4;

/** Lower case, without accents or Urdu vowel marks, so "Ampere" finds "Ampère". */
const plainText = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const examName = (id: string) => examById(id)?.name ?? id;

/** Quizzes where every word of the query appears in the title, subject, topics or exam. */
export function searchQuizzes(quizzes: Quiz[], query: string): Quiz[] {
  const words = plainText(query).split(' ').filter(Boolean);
  if (!words.length) return quizzes;
  return quizzes.filter(q => {
    const text = plainText(
      [
        q.title,
        q.subtitle,
        q.subject,
        ...(q.topics ?? []),
        q.exam,
        q.exam && examName(q.exam),
        // A mock paper's subjects and a mixed set's topics are on its questions.
        ...new Set(q.questions.flatMap(x => [x.section, x.topic])),
      ]
        .filter(Boolean)
        .join(' '),
    );
    return words.every(w => text.includes(w));
  });
}

export interface QuizGroup {
  /** null = "Other": no subject and no exam. */
  name: string | null;
  quizzes: Quiz[];
}

/** By subject, else exam, else "Other". Keeps the given order (newest first) inside and between groups; "Other" is last. */
export function groupQuizzes(quizzes: Quiz[]): QuizGroup[] {
  const groups = new Map<string, QuizGroup>();
  for (const q of quizzes) {
    const name = q.subject?.trim() || (q.exam ? examName(q.exam) : null);
    const key = name ? plainText(name) : '';
    const group = groups.get(key);
    if (group) group.quizzes.push(q);
    else groups.set(key, { name, quizzes: [q] });
  }
  return [...groups.values()].sort((a, b) => +(a.name === null) - +(b.name === null));
}
