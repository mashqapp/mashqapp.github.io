// Ready-made tests (the library/ folder) → a normal saved quiz, so timing, marking and results work as for any other.
import { contentId } from './db';
import { parseQuestions } from './parse';
import type { Quiz } from './types';

/** The whole test, or one named part of it. The same choice always gives the same id, so it is never saved twice. */
export function quizFromLibrary(text: string, section: string | null, now: string): Quiz {
  const { quiz } = parseQuestions(text);
  const picked = section === null ? quiz.questions : quiz.questions.filter(q => q.section === section);
  const questions = picked.map((q, i) => ({ ...q, n: i + 1 }));
  const title = section ?? quiz.title;
  const { subtitle: _s, ...rest } = quiz;
  const subtitle = section === null ? quiz.subtitle : quiz.title;
  return { ...rest, title, ...(subtitle ? { subtitle } : {}), questions, id: contentId(title, questions), created: now, updated: now };
}
