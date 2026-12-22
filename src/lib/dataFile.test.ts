import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import {
  applyImport,
  BACKUP_PREFIX,
  buildExport,
  clearEverything,
  countGroups,
  expiredBackups,
  GROUPS,
  listBackups,
  planImport,
  readExportText,
  readSnapshot,
  type ReadOk,
  type Snapshot,
} from './dataFile';
import { parseQuestions } from './parse';
import type { Attempt, Quiz } from './types';

const NOW = '2026-12-22T10:00:00.000Z';

const quiz = (id: string, updated = '2026-12-20T10:00:00.000Z', title = 'Quiz ' + id): Quiz => ({
  id,
  schema: 1,
  title,
  questions: [{ n: 1, q: 'What is $i^2$?', options: ['1', '-1', 'i', '0'], answer: 1, type: 'mcq', extra: { keep: 1 } }],
  created: '2026-12-20T10:00:00.000Z',
  updated,
  extra: { future: true },
});
const attempt = (id: string, quiz_id: string, status: 'done' | 'active', seconds = 30): Attempt => ({
  id,
  quiz_id,
  attempt: 1,
  mode: 'test',
  started: '2026-12-20T11:00:00.000Z',
  ...(status === 'done' ? { submitted: '2026-12-20T11:05:00.000Z', score: 1, graded: 1 } : {}),
  seconds,
  order: [0],
  answers: { 0: { choice: 1, correct: true } },
  total: 1,
  status,
});

async function seed() {
  await db.quizzes.bulkPut([quiz('qa'), quiz('qb')]);
  await db.attempts.bulkPut([attempt('a1', 'qa', 'done'), attempt('a2', 'qa', 'active'), attempt('a3', 'qb', 'done')]);
  await db.kv.bulkPut([
    { key: 'appearance', value: { theme: 'dark', size: 'l' } },
    { key: 'nudges', value: { backupAt: 10 } },
    { key: 'start', value: { mode: 'practice' } },
    { key: 'prompt', value: { count: 20 } },
  ]);
}
const fileText = (s: Snapshot, groups = GROUPS) => JSON.stringify(buildExport(s, groups, NOW, '0.1.0'));
const read = (text: string) => {
  const r = readExportText(text, NOW);
  if (r.kind !== 'ok') throw new Error('not ok: ' + JSON.stringify(r));
  return r;
};
const all = (mode: 'merge' | 'replace') => Object.fromEntries(GROUPS.map(g => [g, mode]));
const sorted = (s: Snapshot) => ({
  quizzes: [...s.quizzes].sort((a, b) => a.id.localeCompare(b.id)),
  attempts: [...s.attempts].sort((a, b) => a.id.localeCompare(b.id)),
  kv: s.kv.filter(r => !r.key.startsWith(BACKUP_PREFIX)).sort((a, b) => a.key.localeCompare(b.key)),
});

beforeEach(async () => {
  await clearEverything();
});

describe('export', () => {
  it('splits the database into groups with counts', async () => {
    await seed();
    const s = await readSnapshot();
    expect(countGroups(s)).toEqual({ quizzes: 2, records: 2, progress: 1, preferences: 2, settings: 2 });
    const f = buildExport(s, ['quizzes', 'settings'], NOW, '0.1.0');
    expect(f.mashq_export).toBe(1);
    expect(Object.keys(f.groups)).toEqual(['quizzes', 'settings']);
  });

  it('never exports automatic backups', async () => {
    await seed();
    await db.kv.put({ key: BACKUP_PREFIX + NOW, value: { big: true } });
    const f = buildExport(await readSnapshot(), GROUPS, NOW, '0.1.0');
    expect(JSON.stringify(f)).not.toContain(BACKUP_PREFIX);
  });
});

describe('round trip', () => {
  it('export → reset → import gives back exactly the same data', async () => {
    await seed();
    const before = sorted(await readSnapshot());
    const text = fileText(await readSnapshot());
    await clearEverything();
    expect((await readSnapshot()).quizzes).toHaveLength(0);
    await applyImport(read(text), all('merge'), '0.1.0');
    expect(sorted(await readSnapshot())).toEqual(before);
  });

  it('merging the same file twice adds no duplicates', async () => {
    await seed();
    const text = fileText(await readSnapshot());
    await clearEverything();
    await db.quizzes.put(quiz('qz'));
    await applyImport(read(text), all('merge'), '0.1.0');
    const once = sorted(await readSnapshot());
    const plan = await applyImport(read(text), all('merge'), '0.1.0');
    expect(sorted(await readSnapshot())).toEqual(once);
    expect(once.quizzes.map(q => q.id)).toEqual(['qa', 'qb', 'qz']);
    expect(plan.summary.quizzes).toEqual({ added: 0, updated: 0, kept: 2, removed: 0 });
  });

  it('reads back every quiz Mashq can save, cut-off or unusual questions included', async () => {
    const options = (n: number) => Array.from({ length: n }, (_, i) => 'opt ' + i);
    for (const n of [0, 1, 7, 11]) {
      const parsed = parseQuestions(JSON.stringify([{ question: 'Fine?', options: ['a', 'b'], answer: 0 }, { question: 'Odd?', options: options(n), answer: 0 }]));
      expect(parsed.issues.some(i => i.level === 'block')).toBe(false);
      const q: Quiz = { ...parsed.quiz, id: 'q' + n, created: NOW, updated: NOW };
      const r = readExportText(JSON.stringify(buildExport({ quizzes: [q], attempts: [], kv: [] }, GROUPS, NOW, 'test')));
      expect(r.kind).toBe('ok');
      expect((r as ReadOk).groups.quizzes![0].questions[1].options).toHaveLength(n);
    }
  });

  it('a damaged file changes nothing', async () => {
    await seed();
    const before = sorted(await readSnapshot());
    const f = buildExport(await readSnapshot(), GROUPS, NOW, '0.1.0');
    (f.groups.quizzes[1] as Quiz).questions[0].answer = 9;
    const r = readExportText(JSON.stringify(f), NOW);
    expect(r).toEqual({ kind: 'damaged', group: 'quizzes', index: 1, field: 'questions[0].answer' });
    expect(readExportText('{"mashq_export":1,"groups":{"quizz', NOW)).toEqual({ kind: 'notJson' });
    expect(sorted(await readSnapshot())).toEqual(before);
  });
});

describe('reading files', () => {
  it('reads a version 1 file written on 14 December forever', () => {
    const v1 = {
      mashq_export: 1,
      exported: '2026-12-14T10:40:00Z',
      app_version: '0.1.0',
      groups: {
        quizzes: [{ id: 'old', schema: 1, title: 'Old', questions: [{ q: 'Q?', options: ['a', 'b'], answer: 0 }] }],
        records: [attempt('r1', 'old', 'done')],
      },
    };
    const r = read(JSON.stringify(v1));
    expect(r.counts).toEqual({ quizzes: 1, records: 1 });
    // Safe repairs: number, type and dates filled in.
    expect(r.groups.quizzes![0].questions[0]).toMatchObject({ n: 1, type: 'mcq' });
    expect(r.groups.quizzes![0].created).toBe(NOW);
  });

  it('keeps unknown groups and fields from a newer Mashq', async () => {
    const f = { mashq_export: 2, groups: { quizzes: [{ ...quiz('qn'), shiny: 1 }], mistakes: [{ id: 'm1' }] } };
    const r = read(JSON.stringify(f));
    expect(r.newer).toBe(true);
    expect(r.unknown).toEqual({ mistakes: [{ id: 'm1' }] });
    await applyImport(r, { quizzes: 'merge' }, '0.1.0');
    expect(await db.quizzes.get('qn')).toMatchObject({ shiny: 1 });
    // Kept aside, and written back out in the next export.
    const out = buildExport(await readSnapshot(), ['quizzes'], NOW, '0.1.0');
    expect(out.groups.mistakes).toEqual([{ id: 'm1' }]);
  });

  it('tells a question file from a backup', () => {
    expect(readExportText('{"title":"T","questions":[]}').kind).toBe('questions');
    expect(readExportText('[{"q":"x"}]').kind).toBe('questions');
    expect(readExportText('{"hello":1}').kind).toBe('notExport');
    expect(readExportText('{"mashq_export":1,"groups":{}}').kind).toBe('empty');
  });

  it('refuses a bad theme, repeated ids and a file that tries to write backups', () => {
    expect(readExportText(JSON.stringify({ mashq_export: 1, groups: { settings: [{ key: 'appearance', value: { theme: '<b>' } }] } })).kind).toBe('damaged');
    expect(readExportText(JSON.stringify({ mashq_export: 1, groups: { quizzes: [quiz('x'), quiz('x')] } })).kind).toBe('damaged');
    const r = read(JSON.stringify({ mashq_export: 1, groups: { preferences: [{ key: BACKUP_PREFIX + 'x', value: 1 }, { key: 'start', value: 2 }] } }));
    expect(r.groups.preferences).toEqual([{ key: 'start', value: 2 }]);
  });
});

describe('merge and replace', () => {
  const device: Snapshot = {
    quizzes: [quiz('qa', '2026-12-21T00:00:00.000Z'), quiz('qb')],
    attempts: [attempt('a1', 'qa', 'done'), attempt('a2', 'qa', 'active', 10)],
    kv: [{ key: 'start', value: { mode: 'test' } }, { key: 'prompt', value: 1 }],
  };
  const file = (): ReadOk['groups'] => ({
    quizzes: [quiz('qa', '2026-12-20T00:00:00.000Z', 'Older copy'), quiz('qc')],
    records: [attempt('a2', 'qa', 'done')],
    progress: [{ ...attempt('a1', 'qa', 'active') }],
    preferences: [{ key: 'start', value: { mode: 'practice' } }],
  });

  it('merge keeps the newer copy and adds the rest', () => {
    const p = planImport(device, file(), { quizzes: 'merge', records: 'merge', progress: 'merge', preferences: 'merge' });
    expect(p.putQuizzes.map(q => q.id)).toEqual(['qc']);
    expect(p.summary.quizzes).toEqual({ added: 1, updated: 0, kept: 1, removed: 0 });
    // The file finished a2, which is unfinished here: the finished copy wins.
    expect(p.putAttempts.map(a => a.id)).toEqual(['a2']);
    // An unfinished copy never overwrites a finished attempt.
    expect(p.summary.progress).toEqual({ added: 0, updated: 0, kept: 1, removed: 0 });
    expect(p.putKV).toEqual([{ key: 'start', value: { mode: 'practice' } }]);
    expect(p.delQuizzes.length + p.delAttempts.length + p.delKV.length).toBe(0);
    expect(p.replaced).toEqual([]);
  });

  it('replace makes the group the file’s, and only that group', () => {
    const p = planImport(device, file(), { quizzes: 'replace', preferences: 'replace' });
    expect(p.putQuizzes.map(q => q.title)).toEqual(['Older copy', 'Quiz qc']);
    expect(p.delQuizzes).toEqual(['qb']);
    expect(p.delKV).toEqual(['prompt']);
    expect(p.delAttempts).toEqual([]);
    expect(p.replaced).toEqual(['quizzes', 'preferences']);
  });

  it('backs up what Replace removes, in the same write, and keeps backups 7 days', async () => {
    await seed();
    const before = await readSnapshot();
    const r = read(JSON.stringify({ mashq_export: 1, groups: { quizzes: [quiz('qnew')] } }));
    await applyImport(r, { quizzes: 'replace' }, '0.1.0', new Date(NOW));
    expect((await db.quizzes.toArray()).map(q => q.id)).toEqual(['qnew']);
    const [b] = await listBackups(new Date(NOW));
    expect(b.created).toBe(NOW);
    expect(b.file.groups.quizzes).toEqual(before.quizzes);
    // Restoring the backup brings the quizzes back.
    await applyImport(read(JSON.stringify(b.file)), { quizzes: 'replace' }, '0.1.0', new Date(NOW));
    expect((await db.quizzes.toArray()).map(q => q.id).sort()).toEqual(['qa', 'qb']);
    expect(await listBackups(new Date('2026-12-30T10:00:01.000Z'))).toEqual([]);
  });

  it('works out which backups have expired', () => {
    const now = new Date(NOW);
    expect(expiredBackups([BACKUP_PREFIX + '2026-12-15T09:59:00.000Z', BACKUP_PREFIX + '2026-12-16T00:00:00.000Z', BACKUP_PREFIX + 'junk', 'start'], now)).toEqual([
      BACKUP_PREFIX + '2026-12-15T09:59:00.000Z',
      BACKUP_PREFIX + 'junk',
    ]);
  });

  it('a failure part-way through changes nothing', async () => {
    await seed();
    const before = sorted(await readSnapshot());
    const r = read(JSON.stringify({ mashq_export: 1, groups: { quizzes: [quiz('qnew')], preferences: [{ key: 'start', value: 1 }] } }));
    // An attempt with a key the database can't store makes the write fail after the deletes have been queued.
    r.groups.records = [{ ...attempt('x', 'qnew', 'done'), id: undefined as unknown as string }];
    await expect(applyImport(r, { quizzes: 'replace', preferences: 'replace', records: 'merge' }, '0.1.0')).rejects.toThrow();
    expect(sorted(await readSnapshot())).toEqual(before);
    expect(await listBackups()).toEqual([]);
  });
});
