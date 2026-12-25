// Exam blueprints for the prompt builder and the full-mock builder.
// Each one was read on an official page: `source` is that page and `checked` the day. What an official page doesn't
// say is marked `unconfirmed`, and the student is told (t.ask.unconfirmed). Names are "-style": Mashq is not affiliated.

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
  /** Whether wrong answers cost marks, when the marks themselves aren't published. */
  negative?: 'yes' | 'unknown';
  note?: string;
}

export interface Exam {
  id: string;
  /** Shown in menus. */
  name: string;
  /** Used inside prompts ("match the style of …"). */
  promptName: string;
  official: string;
  /** The official page or document the pattern was read on. */
  source: string;
  checked: string;
  /** The question counts or the time are not on an official page. t.ask.unconfirmed says which. */
  unconfirmed?: true;
  streams: Stream[];
}

export const EXAMS: Exam[] = [
  {
    id: 'nust-net',
    name: 'NUST NET',
    promptName: 'NUST Entry Test (NET), Pakistan',
    official: 'https://nust.edu.pk',
    source: 'https://nust.edu.pk/admissions/undergraduates/subjects-included-in-net-with-weightings/', // 200 questions, 180 minutes, no negative marking: nust.edu.pk/faqs
    checked: '2026-12-26',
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
    source: 'https://ecat.uet.edu.pk/General/Ecat', // no negative marking since 2026; 2025 took off 1
    checked: '2026-12-26',
    streams: [
      { id: 'chemistry', name: 'Maths, Physics, Chemistry', minutes: 100, marks: { correct: 4, wrong: 0 }, sections: [{ subject: 'Mathematics', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'Chemistry', count: 30 }, { subject: 'English', count: 10 }] },
      { id: 'computer', name: 'Maths, Physics, Computer Science', minutes: 100, marks: { correct: 4, wrong: 0 }, sections: [{ subject: 'Mathematics', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'Computer Science', count: 30 }, { subject: 'English', count: 10 }] },
      { id: 'medical', name: 'Biology, Physics, Chemistry', minutes: 100, marks: { correct: 4, wrong: 0 }, sections: [{ subject: 'Biology', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'Chemistry', count: 30 }, { subject: 'English', count: 10 }] },
      { id: 'stats-computer', name: 'Maths, Statistics, Computer Science', minutes: 100, marks: { correct: 4, wrong: 0 }, sections: [{ subject: 'Mathematics', count: 30 }, { subject: 'Statistics', count: 30 }, { subject: 'Computer Science', count: 30 }, { subject: 'English', count: 10 }] },
      { id: 'stats-physics', name: 'Maths, Statistics, Physics', minutes: 100, marks: { correct: 4, wrong: 0 }, sections: [{ subject: 'Mathematics', count: 30 }, { subject: 'Statistics', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'English', count: 10 }] },
    ],
  },
  {
    id: 'mdcat',
    name: 'MDCAT',
    promptName: 'PMDC Medical and Dental College Admission Test (MDCAT), Pakistan',
    official: 'https://pmdc.pk',
    source: 'https://pmdc.pk/Documents/Others/Public%20Notice%20Regarding%20Opening%20of%20Online%20Registration%20Portal%20for%20MDCAT-2026.pdf', // the 3 hours: MDCAT-2025 curriculum
    checked: '2026-12-26',
    streams: [
      { id: 'main', name: 'MDCAT', minutes: 180, sections: [{ subject: 'Biology', count: 81 }, { subject: 'Chemistry', count: 45 }, { subject: 'Physics', count: 36 }, { subject: 'English', count: 9 }, { subject: 'Logical Reasoning', count: 9 }] },
    ],
  },
  {
    id: 'fast',
    name: 'FAST',
    promptName: 'FAST-NUCES admission test, Pakistan',
    official: 'https://nu.edu.pk',
    source: 'https://www.nu.edu.pk/Admissions/TestPattern', // gives weights (50, 20, 20, 10%) and negative marking, not counts or marks
    checked: '2026-12-26',
    unconfirmed: true,
    streams: [
      { id: 'computing', name: 'Computing & Engineering', minutes: 120, negative: 'yes', sections: [{ subject: 'Advanced Mathematics', count: 50 }, { subject: 'Basic Mathematics', count: 20 }, { subject: 'Analytical Reasoning (IQ)', count: 20 }, { subject: 'English', count: 30 }], note: 'Sections are timed separately in the real test.' },
    ],
  },
  {
    id: 'giki',
    name: 'GIKI',
    promptName: 'GIK Institute admission test, Pakistan',
    official: 'https://giki.edu.pk',
    source: 'https://giki.edu.pk/admissions/admissions-undergraduates/', // subjects only; the 2026 prospectus has no counts, time or marks
    checked: '2026-12-26',
    unconfirmed: true,
    streams: [{ id: 'main', name: 'GIKI', minutes: 120, negative: 'unknown', sections: [{ subject: 'Mathematics', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'English', count: 20 }] }],
  },
  {
    id: 'pieas',
    name: 'PIEAS',
    promptName: 'PIEAS BS entry test, Pakistan',
    official: 'https://admissions.pieas.edu.pk',
    source: 'https://admissions.pieas.edu.pk/Admissions/Contents/Information%20leaflet%20BS-Programs-Updated_02012026.pdf',
    checked: '2026-12-26',
    streams: [
      { id: 'main', name: 'Pre-Engineering', minutes: 180, sections: [{ subject: 'Mathematics', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'Chemistry', count: 30 }, { subject: 'English', count: 10 }] },
      { id: 'medical', name: 'Pre-Medical', minutes: 180, sections: [{ subject: 'Mathematics (Matric level)', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'Chemistry', count: 30 }, { subject: 'English', count: 10 }] },
      { id: 'computer', name: 'ICS', minutes: 180, sections: [{ subject: 'Mathematics', count: 30 }, { subject: 'Physics', count: 30 }, { subject: 'Computer Science', count: 30 }, { subject: 'English', count: 10 }] },
      { id: 'general', name: 'General Science', minutes: 180, sections: [{ subject: 'Mathematics', count: 60 }, { subject: 'Physics (Matric level)', count: 30 }, { subject: 'English', count: 10 }] },
    ],
  },
];

export const examById = (id: string) => EXAMS.find(e => e.id === id);

export const streamTotal = (s: Stream) => s.sections.reduce((n, x) => n + x.count, 0);
