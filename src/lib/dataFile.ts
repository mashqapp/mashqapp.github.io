// Export, import, automatic backups and reset (docs/DATA.md). With no server, the export file is the student's only backup.
// The rules are plain functions over a snapshot of the database, so they can be tested without a browser:
//   readExportText → checks the WHOLE file and returns clean groups, or an error. Nothing is written.
//   planImport     → works out every write and delete from the device's snapshot and the student's choices.
//   applyImport    → writes the plan, the automatic backup and the clean-up of old backups in ONE transaction.
// Old export files must import forever: never remove a branch from upgradeFile().
import { db, type KV } from './db';
import type { Attempt, Quiz } from './types';

/** Format version written into new files. Bump only with a matching branch in upgradeFile(). */
export const EXPORT_VERSION = 1;

export const GROUPS = ['quizzes', 'records', 'progress', 'preferences', 'settings'] as const;
export type Group = (typeof GROUPS)[number];
export type Mode = 'merge' | 'replace';

/** kv keys that belong to Settings; every other key is a Preference. */
const SETTINGS_KEYS = new Set(['appearance', 'nudges']);
/** kv keys that are never exported or imported as ordinary rows. */
export const BACKUP_PREFIX = 'backup:';
/** Groups from a newer Mashq, kept aside so they survive here and go back out in the next export. */
export const ASIDE_PREFIX = 'aside:';
export const BACKUP_DAYS = 7;

const isPrivateKey = (key: string) => key.startsWith(BACKUP_PREFIX) || key.startsWith(ASIDE_PREFIX);
export function kvGroup(key: string): 'preferences' | 'settings' | null {
  if (isPrivateKey(key)) return null;
  return SETTINGS_KEYS.has(key) ? 'settings' : 'preferences';
}

export interface Snapshot {
  quizzes: Quiz[];
  attempts: Attempt[];
  kv: KV[];
}

export interface ExportFile {
  mashq_export: number;
  exported: string;
  app_version: string;
  groups: Record<string, unknown[]>;
}

export interface CleanGroups {
  quizzes?: Quiz[];
  records?: Attempt[];
  progress?: Attempt[];
  preferences?: KV[];
  settings?: KV[];
}

/* ------------------------------------------------------------------ export */

export async function readSnapshot(): Promise<Snapshot> {
  return db.transaction('r', db.quizzes, db.attempts, db.kv, async () => ({
    quizzes: await db.quizzes.toArray(),
    attempts: await db.attempts.toArray(),
    kv: await db.kv.toArray(),
  }));
}

/** The items of one group in a snapshot. */
export function groupItems(s: Snapshot, g: Group): unknown[] {
  if (g === 'quizzes') return s.quizzes;
  if (g === 'records') return s.attempts.filter(a => a.status === 'done');
  if (g === 'progress') return s.attempts.filter(a => a.status !== 'done');
  return s.kv.filter(r => kvGroup(r.key) === g);
}

export function countGroups(s: Snapshot): Record<Group, number> {
  return Object.fromEntries(GROUPS.map(g => [g, groupItems(s, g).length])) as Record<Group, number>;
}

/** Groups kept aside from a newer version's file. They always go back out, so nothing is lost on a round trip. */
function asideGroups(s: Snapshot): Record<string, unknown[]> {
  const out: Record<string, unknown[]> = {};
  for (const r of s.kv) if (r.key.startsWith(ASIDE_PREFIX) && Array.isArray(r.value)) out[r.key.slice(ASIDE_PREFIX.length)] = r.value;
  return out;
}

export function buildExport(s: Snapshot, groups: readonly Group[], now: string, appVersion: string): ExportFile {
  const out: Record<string, unknown[]> = { ...asideGroups(s) };
  for (const g of GROUPS) if (groups.includes(g)) out[g] = groupItems(s, g);
  return { mashq_export: EXPORT_VERSION, exported: now, app_version: appVersion, groups: out };
}

export const exportFileName = (now: Date) => `mashq-backup-${now.toISOString().slice(0, 10)}.json`;

/* ------------------------------------------------------------------ checks */

export type ReadError =
  | { kind: 'notJson' }
  /** JSON, but questions rather than a Mashq backup: offer to open it as a quiz. */
  | { kind: 'questions' }
  | { kind: 'notExport' }
  | { kind: 'empty' }
  /** One item is damaged. The whole file is refused, so nothing changes. */
  | { kind: 'damaged'; group: string; index: number; field: string };

export interface ReadOk {
  kind: 'ok';
  groups: CleanGroups;
  counts: Partial<Record<Group, number>>;
  /** Groups this version doesn't know (from a newer Mashq). Kept aside, never dropped. */
  unknown: Record<string, unknown[]>;
  /** The file came from a newer Mashq than this one. */
  newer: boolean;
  exported?: string;
}

class Bad extends Error {
  constructor(public field: string) {
    super(field);
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min = 0): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isDate = (v: unknown): v is string => typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v));
const need = (ok: boolean, field: string) => {
  if (!ok) throw new Bad(field);
};
const optString = (o: Record<string, unknown>, k: string) => need(o[k] === undefined || o[k] === null || typeof o[k] === 'string', k);

function checkQuiz(v: unknown, now: string): Quiz {
  need(isObj(v), 'quiz');
  const o = v as Record<string, unknown>;
  need(typeof o.id === 'string' && o.id.length > 0 && o.id.length <= 200, 'id');
  need(typeof o.title === 'string', 'title');
  for (const k of ['subtitle', 'subject', 'level', 'exam', 'source', 'note']) optString(o, k);
  need(o.topics === undefined || (Array.isArray(o.topics) && o.topics.every(x => typeof x === 'string')), 'topics');
  need(o.time_limit === undefined || o.time_limit === null || (isNum(o.time_limit) && o.time_limit > 0), 'time_limit');
  need(o.marking === undefined || (isObj(o.marking) && isNum(o.marking.correct) && isNum(o.marking.wrong)), 'marking');
  need(Array.isArray(o.questions), 'questions');
  const questions = (o.questions as unknown[]).map((q, i) => {
    need(isObj(q), `questions[${i}]`);
    const x = q as Record<string, unknown>;
    need(typeof x.q === 'string', `questions[${i}].q`);
    // Any number of options: a cut-off AI reply is saved with 0 or 1, and Mashq must always read its own backups.
    need(Array.isArray(x.options) && x.options.every(s => typeof s === 'string'), `questions[${i}].options`);
    need(x.answer === null || x.answer === undefined || (isInt(x.answer) && x.answer < (x.options as string[]).length), `questions[${i}].answer`);
    for (const k of ['explanation', 'topic', 'difficulty', 'image', 'section']) optString(x, k);
    // Repair what is safe: a missing number or type.
    return { ...x, n: isInt(x.n, 1) ? x.n : i + 1, answer: x.answer ?? null, type: 'mcq' } as Quiz['questions'][number];
  });
  return {
    ...(o as unknown as Quiz),
    schema: 1,
    questions,
    created: isDate(o.created) ? o.created : now,
    updated: isDate(o.updated) ? o.updated : now,
  };
}

function checkAttempt(v: unknown): Attempt {
  need(isObj(v), 'attempt');
  const o = v as Record<string, unknown>;
  need(typeof o.id === 'string' && o.id.length > 0 && o.id.length <= 200, 'id');
  need(typeof o.quiz_id === 'string' && o.quiz_id.length > 0, 'quiz_id');
  need(o.mode === 'test' || o.mode === 'practice', 'mode');
  need(o.status === 'active' || o.status === 'done', 'status');
  need(isDate(o.started), 'started');
  need(o.submitted === undefined || isDate(o.submitted), 'submitted');
  need(isNum(o.seconds) && o.seconds >= 0, 'seconds');
  need(isInt(o.total), 'total');
  need(Array.isArray(o.order) && o.order.every(i => isInt(i)), 'order');
  need(isObj(o.answers), 'answers');
  for (const [k, a] of Object.entries(o.answers as object)) {
    need(/^\d+$/.test(k) && isObj(a), `answers.${k}`);
    const c = (a as Record<string, unknown>).choice;
    need(c === null || c === undefined || isInt(c), `answers.${k}.choice`);
  }
  need(o.paper === undefined || typeof o.paper === 'boolean', 'paper');
  need(o.flags === undefined || (Array.isArray(o.flags) && o.flags.every(i => isInt(i))), 'flags');
  need(o.marking === undefined || (isObj(o.marking) && isNum(o.marking.correct) && isNum(o.marking.wrong)), 'marking');
  for (const k of ['score', 'graded', 'time_limit']) need(o[k] === undefined || isNum(o[k]), k);
  return { ...(o as unknown as Attempt), attempt: isInt(o.attempt, 1) ? o.attempt : 1 };
}

const THEMES = ['system', 'light', 'dark'];
const SIZES = ['s', 'm', 'l', 'xl'];

function checkKV(v: unknown): KV | null {
  need(isObj(v), 'row');
  const o = v as Record<string, unknown>;
  need(typeof o.key === 'string' && o.key.length > 0 && o.key.length <= 200, 'key');
  // Backups and kept-aside groups are this device's own; a file never writes them.
  if (isPrivateKey(o.key as string)) return null;
  need('value' in o, 'value');
  if (o.key === 'appearance') {
    const a = o.value;
    need(isObj(a) && (a.theme === undefined || THEMES.includes(a.theme as string)) && (a.size === undefined || SIZES.includes(a.size as string)), 'appearance');
    // Any short name: a theme or skin from a newer Mashq must not make the file unreadable.
    const { look, skin } = a as Record<string, unknown>;
    for (const id of [look, skin]) need(id === undefined || (typeof id === 'string' && id.length <= 40), 'appearance');
  }
  return { key: o.key as string, value: o.value };
}

/** Bring an older file up to the current shape. Never remove a branch: old files must import forever. */
function upgradeFile(raw: Record<string, unknown>): { groups: Record<string, unknown>; newer: boolean } | null {
  const v = raw.mashq_export;
  if (!isInt(v, 1) || !isObj(raw.groups)) return null;
  // v1 (2026-12-14): the current shape. Later versions add branches above this line that convert to it.
  // A file from a NEWER version: read the groups we know; the rest are kept aside.
  return { groups: raw.groups, newer: v > EXPORT_VERSION };
}

/** Read and check a whole file. Nothing is written. Any damaged item refuses the whole file. */
export function readExportText(text: string, now = new Date().toISOString()): ReadOk | ReadError {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return { kind: 'notJson' };
  }
  if (!isObj(raw) || !('mashq_export' in raw)) {
    // A question file (the old quiz tool's Questions.json, or an AI's JSON) rather than a backup.
    const looksLikeQuestions = Array.isArray(raw) || (isObj(raw) && (Array.isArray(raw.questions) || Array.isArray(raw.mcqs)));
    return { kind: looksLikeQuestions ? 'questions' : 'notExport' };
  }
  const up = upgradeFile(raw);
  if (!up) return { kind: 'notExport' };

  const groups: CleanGroups = {};
  const counts: Partial<Record<Group, number>> = {};
  const unknown: Record<string, unknown[]> = {};
  for (const [name, items] of Object.entries(up.groups)) {
    if (!(GROUPS as readonly string[]).includes(name)) {
      if (Array.isArray(items) && items.length) unknown[name] = items;
      continue;
    }
    if (!Array.isArray(items)) return { kind: 'damaged', group: name, index: -1, field: name };
    const g = name as Group;
    let index = 0;
    try {
      if (g === 'quizzes') {
        groups.quizzes = items.map((x, i) => ((index = i), checkQuiz(x, now)));
        const ids = new Set(groups.quizzes.map(q => q.id));
        if (ids.size !== groups.quizzes.length) throw new Bad('id (repeated)');
      } else if (g === 'records' || g === 'progress') {
        const list = items.map((x, i) => ((index = i), checkAttempt(x)));
        if (new Set(list.map(a => a.id)).size !== list.length) throw new Bad('id (repeated)');
        groups[g] = list;
      } else {
        groups[g] = items.map((x, i) => ((index = i), checkKV(x))).filter((r): r is KV => r !== null);
      }
    } catch (e) {
      if (e instanceof Bad) return { kind: 'damaged', group: g, index, field: e.field };
      throw e;
    }
    counts[g] = groups[g]!.length;
  }
  // An attempt filed under the wrong group (hand-edited file) goes where its status says, so nothing is lost.
  const allAttempts = [...(groups.records ?? []), ...(groups.progress ?? [])];
  if (groups.records) groups.records = allAttempts.filter(a => a.status === 'done');
  if (groups.progress) groups.progress = allAttempts.filter(a => a.status !== 'done');
  if (groups.records && !groups.progress && allAttempts.some(a => a.status !== 'done')) groups.progress = allAttempts.filter(a => a.status !== 'done');
  if (groups.progress && !groups.records && allAttempts.some(a => a.status === 'done')) groups.records = allAttempts.filter(a => a.status === 'done');
  for (const g of ['records', 'progress'] as const) if (groups[g]) counts[g] = groups[g]!.length;

  if (!Object.keys(groups).length && !Object.keys(unknown).length) return { kind: 'empty' };
  return { kind: 'ok', groups, counts, unknown, newer: up.newer, exported: isDate(raw.exported) ? raw.exported : undefined };
}

/* ------------------------------------------------------------------ plan */

export interface GroupSummary {
  added: number;
  updated: number;
  /** Same item already here and at least as new: left alone. */
  kept: number;
  /** Removed by Replace. */
  removed: number;
}

export interface ImportPlan {
  putQuizzes: Quiz[];
  putAttempts: Attempt[];
  putKV: KV[];
  delQuizzes: string[];
  delAttempts: string[];
  delKV: string[];
  /** Groups being replaced: their current contents are backed up first. */
  replaced: Group[];
  summary: Partial<Record<Group, GroupSummary>>;
}

/** Which of two copies of the same attempt is newer. A finished attempt always beats an unfinished one. */
function attemptRank(a: Attempt): [number, string, number, number] {
  return [a.status === 'done' ? 1 : 0, a.submitted ?? '', a.seconds, Object.keys(a.answers).length];
}
function newer(a: Attempt, b: Attempt): boolean {
  const x = attemptRank(a);
  const y = attemptRank(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

/**
 * Every write and delete for an import. Merge: add what is new; for the same item keep the newer copy (for settings
 * and preferences, which carry no date, the file's value). Replace: this group on the device becomes the file's.
 * A finished attempt is never overwritten by an unfinished copy of itself, in either mode.
 */
export function planImport(device: Snapshot, file: CleanGroups, choices: Partial<Record<Group, Mode>>): ImportPlan {
  const plan: ImportPlan = { putQuizzes: [], putAttempts: [], putKV: [], delQuizzes: [], delAttempts: [], delKV: [], replaced: [], summary: {} };
  const attemptsById = new Map(device.attempts.map(a => [a.id, a]));

  for (const g of GROUPS) {
    const mode = choices[g];
    const items = file[g];
    if (!mode || !items) continue;
    const sum: GroupSummary = { added: 0, updated: 0, kept: 0, removed: 0 };
    if (mode === 'replace') plan.replaced.push(g);

    if (g === 'quizzes') {
      const here = new Map(device.quizzes.map(q => [q.id, q]));
      const incoming = new Set((items as Quiz[]).map(q => q.id));
      for (const q of items as Quiz[]) {
        const old = here.get(q.id);
        if (!old) sum.added++, plan.putQuizzes.push(q);
        else if (mode === 'replace' || q.updated > old.updated) sum.updated++, plan.putQuizzes.push(q);
        else sum.kept++;
      }
      if (mode === 'replace') for (const q of device.quizzes) if (!incoming.has(q.id)) sum.removed++, plan.delQuizzes.push(q.id);
    } else if (g === 'records' || g === 'progress') {
      const list = items as Attempt[];
      const incoming = new Set(list.map(a => a.id));
      for (const a of list) {
        const old = attemptsById.get(a.id);
        if (!old) sum.added++, plan.putAttempts.push(a);
        else if (old.status === 'done' && a.status !== 'done') sum.kept++;
        else if ((mode === 'replace' && old.status === a.status) || newer(a, old)) sum.updated++, plan.putAttempts.push(a);
        else sum.kept++;
      }
      if (mode === 'replace')
        for (const a of groupItems(device, g) as Attempt[]) if (!incoming.has(a.id)) sum.removed++, plan.delAttempts.push(a.id);
    } else {
      const here = new Map(device.kv.filter(r => kvGroup(r.key) === g).map(r => [r.key, r]));
      const incoming = new Set((items as KV[]).map(r => r.key));
      for (const r of items as KV[]) {
        // A key from the file is filed by this version's rules, so it can't land in the wrong group.
        if (kvGroup(r.key) !== g) continue;
        const old = here.get(r.key);
        if (!old) sum.added++;
        else if (JSON.stringify(old.value) === JSON.stringify(r.value)) {
          sum.kept++;
          continue;
        } else sum.updated++;
        plan.putKV.push(r);
      }
      if (mode === 'replace') for (const key of here.keys()) if (!incoming.has(key)) sum.removed++, plan.delKV.push(key);
    }
    plan.summary[g] = sum;
  }
  return plan;
}

/* ------------------------------------------------------------------ write */

export interface Backup {
  key: string;
  created: string;
  file: ExportFile;
}

/** Old automatic backups to remove, by key. */
export function expiredBackups(keys: string[], now: Date): string[] {
  const limit = now.getTime() - BACKUP_DAYS * 86_400_000;
  return keys.filter(k => k.startsWith(BACKUP_PREFIX) && !(Date.parse(k.slice(BACKUP_PREFIX.length)) >= limit));
}

/**
 * Write a plan in ONE transaction: the automatic backup of every group being replaced, then the deletes and writes,
 * then the clean-up of backups older than 7 days. If anything fails, nothing changes.
 */
export async function applyImport(file: ReadOk, choices: Partial<Record<Group, Mode>>, appVersion: string, now = new Date()): Promise<ImportPlan> {
  return db.transaction('rw', db.quizzes, db.attempts, db.kv, async () => {
    const device: Snapshot = { quizzes: await db.quizzes.toArray(), attempts: await db.attempts.toArray(), kv: await db.kv.toArray() };
    const plan = planImport(device, file.groups, choices);
    const iso = now.toISOString();
    if (plan.replaced.length) {
      const backup: Backup = { key: BACKUP_PREFIX + iso, created: iso, file: buildExport(device, plan.replaced, iso, appVersion) };
      await db.kv.put({ key: backup.key, value: backup });
    }
    await db.quizzes.bulkDelete(plan.delQuizzes);
    await db.attempts.bulkDelete(plan.delAttempts);
    await db.kv.bulkDelete(plan.delKV);
    await db.quizzes.bulkPut(plan.putQuizzes);
    await db.attempts.bulkPut(plan.putAttempts);
    await db.kv.bulkPut(plan.putKV);
    // Groups from a newer Mashq: kept aside whole, and written back out in the next export.
    await db.kv.bulkPut(Object.entries(file.unknown).map(([name, value]) => ({ key: ASIDE_PREFIX + name, value })));
    await db.kv.bulkDelete(expiredBackups(device.kv.map(r => r.key), now));
    return plan;
  });
}

export async function listBackups(now = new Date()): Promise<Backup[]> {
  const rows = await db.kv.where('key').startsWith(BACKUP_PREFIX).toArray();
  const old = new Set(expiredBackups(rows.map(r => r.key), now));
  if (old.size) await db.kv.bulkDelete([...old]);
  return rows
    .filter(r => !old.has(r.key))
    .map(r => r.value as Backup)
    .sort((a, b) => b.created.localeCompare(a.created));
}

/** Reset: empties every store in one transaction. The database itself is never deleted or recreated. */
export async function clearEverything() {
  await db.transaction('rw', db.quizzes, db.attempts, db.kv, async () => {
    await db.quizzes.clear();
    await db.attempts.clear();
    await db.kv.clear();
  });
}

/** Hand a file to the browser to save. */
export function downloadFile(name: string, content: string | Blob, type = 'application/json') {
  const url = URL.createObjectURL(typeof content === 'string' ? new Blob([content], { type }) : content);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
