// Aggregate (merit) formulas, kept as data. Each one carries its official source and the date it was read there.
// RULE: a formula that can't be confirmed on an official page is not published: give it `unconfirmed` instead.
// To re-check one: open `source`, compare the weights, change `checked`. Weights of a route add up to 100 (tested).

/** What the student enters. The same marks are shared by every calculator, so they are typed once. */
export type MarkKey = 'ssc' | 'olevel' | 'hssc' | 'hssc1' | 'last' | 'test';

export interface Part {
  key: MarkKey;
  weight: number;
}

/** One way to calculate, e.g. for FSc or for O/A Level students. */
export interface Route {
  id: string;
  parts: Part[];
}

export interface Formula {
  /** Same id as in exams.ts. */
  id: string;
  /** Usual total of the test, filled in as a suggestion. */
  testTotal?: number;
  /** The test part is a percentile given by the university, not marks. */
  percentile?: boolean;
  source: string;
  /** Which document or page it came from. */
  sourceName: string;
  checked: string;
  routes: Route[];
}

export interface Unconfirmed {
  id: string;
  unconfirmed: true;
  source: string;
  checked: string;
}

const p = (key: MarkKey, weight: number): Part => ({ key, weight });

export const FORMULAS: (Formula | Unconfirmed)[] = [
  {
    id: 'nust-net',
    testTotal: 200,
    source: 'https://nust.edu.pk/admissions/undergraduates/merit-criteria-for-admission-on-net-basis/',
    sourceName: 'NUST merit criteria',
    checked: '2026-12-24',
    routes: [
      { id: 'fsc', parts: [p('test', 75), p('hssc', 15), p('ssc', 10)] },
      { id: 'alevel', parts: [p('test', 75), p('olevel', 25)] },
    ],
  },
  {
    // UET's 2025 prospectus: ECAT 33, First Year 50, Matric 17. Its current FAQ names only First Year and ECAT, the 2026
    // prospectus can't be downloaded and the official calculator has no settings loaded. Publish once UET shows one formula.
    id: 'ecat',
    unconfirmed: true,
    source: 'https://admission.uet.edu.pk/merit-calculator',
    checked: '2026-12-24',
  },
  {
    // Regulations 2026, public (3) and private (2) colleges alike.
    id: 'mdcat',
    testTotal: 180,
    source: 'https://pmdc.pk/Publication/LawsAndRegulations',
    sourceName: 'PMDC Admissions Regulations 2026',
    checked: '2026-12-24',
    routes: [{ id: 'fsc', parts: [p('test', 50), p('hssc', 40), p('ssc', 10)] }],
  },
  {
    id: 'fast',
    source: 'https://nu.edu.pk/Admissions/EligibilityCriteria',
    sourceName: 'FAST eligibility criteria',
    checked: '2026-12-24',
    routes: [
      { id: 'computing', parts: [p('test', 50), p('hssc', 40), p('ssc', 10)] },
      { id: 'engineering', parts: [p('test', 33), p('hssc', 50), p('ssc', 17)] },
    ],
  },
  {
    id: 'giki',
    source: 'https://giki.edu.pk/admissions/admissions-undergraduates/eligibility-criteria/',
    sourceName: 'GIKI eligibility criteria',
    checked: '2026-12-24',
    routes: [
      { id: 'fsc', parts: [p('test', 85), p('ssc', 15)] },
      { id: 'alevel', parts: [p('test', 85), p('olevel', 15)] },
      { id: 'other', parts: [p('test', 85), p('last', 15)] },
    ],
  },
  {
    id: 'pieas',
    percentile: true,
    source: 'https://admissions.pieas.edu.pk/FAQs.html',
    sourceName: 'PIEAS admission FAQs',
    checked: '2026-12-24',
    routes: [
      { id: 'fsc', parts: [p('test', 60), p('hssc1', 25), p('ssc', 15)] },
      { id: 'alevel', parts: [p('test', 60), p('olevel', 40)] },
    ],
  },
];

export const isConfirmed = (f: Formula | Unconfirmed): f is Formula => !('unconfirmed' in f);
export const formulaById = (id?: string) => FORMULAS.find(f => f.id === id);

/** As typed. Kept as text so a half-typed number isn't changed under the student's fingers. */
export interface MarkEntry {
  got: string;
  of: string;
}
export type Problem = 'empty' | 'number' | 'over';

/** Percentage from marks obtained out of a total. `of` may stay empty only for a percentile. */
export function entryPercent(e: MarkEntry | undefined, percentile = false): number | Problem {
  const got = (e?.got ?? '').trim();
  const of = percentile ? '100' : (e?.of ?? '').trim();
  if (!got || !of) return 'empty';
  const [a, b] = [got, of].map(s => (/^\d+([.,]\d+)?$/.test(s) ? parseFloat(s.replace(',', '.')) : NaN));
  if (Number.isNaN(a) || Number.isNaN(b) || b <= 0) return 'number';
  if (a > b) return 'over';
  return (a / b) * 100;
}

/** Aggregate out of 100, or null while any part is missing. */
export function aggregate(route: Route, percents: Partial<Record<MarkKey, number>>): number | null {
  let sum = 0;
  for (const { key, weight } of route.parts) {
    const v = percents[key];
    if (v === undefined) return null;
    sum += (v * weight) / 100;
  }
  return sum;
}

/** Everything typed into the calculators. Saved under 'aggregate' (the Choices group), so a backup carries it. */
export interface AggregateMarks {
  marks: Partial<Record<Exclude<MarkKey, 'test'>, MarkEntry>>;
  /** Test marks and the chosen route, per exam. */
  tests: Record<string, MarkEntry>;
  routes: Record<string, string>;
}
export const NO_MARKS: AggregateMarks = { marks: {}, tests: {}, routes: {} };

/** Read what was saved, whatever shape an edited file left it in. */
export function readMarks(v: unknown): AggregateMarks {
  const obj = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
  const entries = (x: unknown) =>
    Object.fromEntries(Object.entries(obj(x)).map(([k, e]) => [k, { got: String(obj(e).got ?? ''), of: String(obj(e).of ?? '') }]));
  const o = obj(v);
  return {
    marks: entries(o.marks),
    tests: entries(o.tests),
    routes: Object.fromEntries(Object.entries(obj(o.routes)).filter((r): r is [string, string] => typeof r[1] === 'string')),
  };
}

export const chosenRoute = (f: Formula, m: AggregateMarks) => f.routes.find(r => r.id === m.routes[f.id]) ?? f.routes[0];

export function percentsFor(f: Formula, m: AggregateMarks): Partial<Record<MarkKey, number>> {
  const out: Partial<Record<MarkKey, number>> = {};
  for (const { key } of chosenRoute(f, m).parts) {
    const v = key === 'test' ? entryPercent(m.tests[f.id], f.percentile) : entryPercent(m.marks[key]);
    if (typeof v === 'number') out[key] = v;
  }
  return out;
}

/**
 * The aggregate if a mock's percentage were the real test score. 'marks' = school marks still missing;
 * null = this exam has no usable formula (a percentile can't be known from a mock).
 */
export function aggregateWithMock(exam: string | undefined, m: AggregateMarks, testPercent: number): number | 'marks' | null {
  const f = formulaById(exam);
  if (!f || !isConfirmed(f) || f.percentile) return null;
  const test = Math.min(100, Math.max(0, testPercent));
  return aggregate(chosenRoute(f, m), { ...percentsFor(f, m), test }) ?? 'marks';
}
