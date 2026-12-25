export interface Question {
  /** Position in the quiz, 1-based, after renumbering. */
  n: number;
  /** Number as written in the source, if it differed. */
  orig_n?: number;
  q: string;
  options: string[];
  /** Index into options, or null when no usable answer was found (ungraded). */
  answer: number | null;
  explanation?: string | null;
  topic?: string;
  difficulty?: string;
  image?: string;
  type: 'mcq';
  section?: string;
  /** Unknown fields from the source, kept so nothing is lost. */
  extra?: Record<string, unknown>;
}

/** Marks per correct answer and marks taken off per wrong answer. Skipped questions score 0. */
export interface Marking {
  correct: number;
  wrong: number;
}

export interface Quiz {
  id: string;
  schema: 1;
  title: string;
  subtitle?: string;
  subject?: string;
  topics?: string[];
  level?: string;
  exam?: string;
  /** Seconds for the whole test. */
  time_limit?: number;
  /** Absent = 1 mark each, no negative marking. */
  marking?: Marking;
  source?: string;
  note?: string;
  questions: Question[];
  created: string;
  updated: string;
  extra?: Record<string, unknown>;
}

export type IssueLevel = 'block' | 'major' | 'minor';

export interface Issue {
  level: IssueLevel;
  code: string;
  /** Question number (1-based) this is about, if any. */
  n?: number;
  /** Values for the UI message (see strings). */
  p?: Record<string, string | number>;
  /** English message, used in prompts written for the AI. */
  msg: string;
}

export interface Repair {
  code: string;
  n?: number;
}

export interface ParseResult {
  format: 'text' | 'json';
  quiz: Omit<Quiz, 'id' | 'created' | 'updated'>;
  issues: Issue[];
  /** Things fixed silently, for the curious. */
  repairs: Repair[];
}

export interface AnswerRecord {
  choice: number | null;
  correct?: boolean;
  /** Seconds spent on this question: the time since the previous answer was tapped, added up when the answer changes. */
  time_sec?: number;
  /** The test clock when the answer was last tapped. */
  at_sec?: number;
  /** The text the student picked, when a later correction removed that option from the question. */
  removed_option?: string;
}

export interface Attempt {
  id: string;
  quiz_id: string;
  attempt: number;
  mode: 'test' | 'practice';
  started: string;
  submitted?: string;
  seconds: number;
  time_limit?: number;
  /** Question order shown, as indexes into quiz.questions. */
  order: number[];
  answers: Record<number, AnswerRecord>;
  flags?: number[];
  /** A Paper test: an answer can't be changed, and it always opens in the Paper skin. Set when the test starts, never later. */
  paper?: boolean;
  /** Skins that show one question at a time: the question on screen, so a reload comes back to it. */
  current?: number;
  /** The test clock when time was last added to a question by moving between questions. */
  booked_sec?: number;
  /** The quiz's marking when this attempt started. Absent on attempts from before marking existed: 1 mark each. */
  marking?: Marking;
  score?: number;
  graded?: number;
  total: number;
  status: 'active' | 'done';
  extra?: Record<string, unknown>;
}
