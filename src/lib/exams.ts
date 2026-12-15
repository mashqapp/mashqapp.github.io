// Exam blueprints for the prompt builder, the full-mock builder and (later) marking and calculators.
// Patterns come from recent public guides (Dec 2026) and DISAGREE in places; every one is re-checked against
// the official site before launch (docs/PLAN.md, Fri 25 Dec). Names are "-style": Mashq is not affiliated.

export interface Section {
  subject: string;
  count: number;
}

export interface Stream {
  id: string;
  name: string;
  minutes: number;
  sections: Section[];
  /** Marks per correct answer, and marks taken off per wrong answer (0 = no negative marking). */
  marks?: { correct: number; wrong: number };
  note?: string;
}

export interface Exam {
  id: string;
  /** Shown in menus. */
  name: string;
  /** Used inside prompts ("match the style of …"). */
  promptName: string;
  official: string;
  streams: Stream[];
}

export const EXAMS: Exam[] = [
  {
    id: 'nust-net',
    name: 'NUST NET',
    promptName: 'NUST Entry Test (NET), Pakistan',
    official: 'https://nust.edu.pk',
    streams: [
      { id: 'engineering', name: 'Engineering', minutes: 180, sections: [{ subject: 'Mathematics', count: 100 }, { subject: 'Physics', count: 60 }, { subject: 'English', count: 40 }] },
      { id: 'applied', name: 'Applied Sciences', minutes: 180, sections: [{ subject: 'Biology', count: 100 }, { subject: 'Chemistry', count: 60 }, { subject: 'English', count: 40 }] },
      { id: 'business', name: 'Business & Social Sciences', minutes: 180, sections: [{ subject: 'Quantitative Mathematics', count: 100 }, { subject: 'English', count: 100 }] },
      { id: 'natural', name: 'Natural Sciences', minutes: 180, sections: [{ subject: 'Mathematics', count: 100 }, { subject: 'English', count: 100 }] },
      { id: 'architecture', name: 'Architecture', minutes: 180, sections: [{ subject: 'Design Aptitude', count: 100 }, { subject: 'Mathematics', count: 60 }, { subject: 'English', count: 40 }] },
    ],
  },
  {
    id: 'ecat',
    name: 'ECAT',
    promptName: 'UET Engineering College Admission Test (ECAT), Pakistan',
    official: 'https://ecat.uet.edu.pk',
    streams: [
      { id: 'chemistry', name: 'Maths, Physics, Chemistry', minutes: 100, marks: { correct: 4, wrong: 0 }, sections: [{ subject: 'Mathematics', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'Chemistry', count: 30 }, { subject: 'English', count: 10 }] },
      { id: 'computer', name: 'Maths, Physics, Computer Science', minutes: 100, marks: { correct: 4, wrong: 0 }, sections: [{ subject: 'Mathematics', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'Computer Science', count: 30 }, { subject: 'English', count: 10 }] },
    ],
  },
  {
    id: 'mdcat',
    name: 'MDCAT',
    promptName: 'PMDC Medical and Dental College Admission Test (MDCAT), Pakistan',
    official: 'https://pmdc.pk',
    streams: [
      { id: 'main', name: 'MDCAT', minutes: 180, sections: [{ subject: 'Biology', count: 81 }, { subject: 'Chemistry', count: 45 }, { subject: 'Physics', count: 36 }, { subject: 'English', count: 9 }, { subject: 'Logical Reasoning', count: 9 }] },
    ],
  },
  {
    id: 'fast',
    name: 'FAST',
    promptName: 'FAST-NUCES admission test, Pakistan',
    official: 'https://nu.edu.pk',
    streams: [
      { id: 'computing', name: 'Computing & Engineering', minutes: 120, sections: [{ subject: 'Advanced Mathematics', count: 50 }, { subject: 'Basic Mathematics', count: 20 }, { subject: 'Analytical Reasoning (IQ)', count: 20 }, { subject: 'English', count: 30 }], note: 'Sections are timed separately in the real test.' },
    ],
  },
  {
    id: 'giki',
    name: 'GIKI',
    promptName: 'GIK Institute admission test, Pakistan',
    official: 'https://giki.edu.pk',
    streams: [{ id: 'main', name: 'GIKI', minutes: 120, sections: [{ subject: 'Mathematics', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'English', count: 20 }] }],
  },
  {
    id: 'pieas',
    name: 'PIEAS',
    promptName: 'PIEAS BS entry test, Pakistan',
    official: 'https://admissions.pieas.edu.pk',
    streams: [{ id: 'main', name: 'PIEAS', minutes: 180, sections: [{ subject: 'Mathematics', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'Chemistry', count: 20 }, { subject: 'English', count: 20 }] }],
  },
];

export const examById = (id: string) => EXAMS.find(e => e.id === id);

export const streamTotal = (s: Stream) => s.sections.reduce((n, x) => n + x.count, 0);
