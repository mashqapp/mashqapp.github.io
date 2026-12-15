// Data-safety harness (docs/DATA.md): data written by every past schema version must still be readable by the current app.
// To add a version: keep every fixture below, add a new one for the new version, and make sure all of them pass.
import 'fake-indexeddb/auto';
import { describe, expect, it, beforeEach } from 'vitest';
import Dexie from 'dexie';

interface Fixture {
  /** Schema version that wrote this data. */
  version: number;
  stores: Record<string, string>;
  rows: Record<string, unknown[]>;
}

const V1: Fixture = {
  version: 1,
  stores: {
    quizzes: 'id, updated, title',
    attempts: 'id, quiz_id, status, started, [quiz_id+status]',
    kv: 'key',
  },
  rows: {
    quizzes: [
      {
        id: 'qv1',
        schema: 1,
        title: 'Fixture quiz',
        questions: [{ n: 1, q: 'Q?', options: ['a', 'b', 'c', 'd'], answer: 2, explanation: null, type: 'mcq', extra: { board_key_wrong: 'B' } }],
        created: '2026-12-14T10:00:00.000Z',
        updated: '2026-12-14T10:00:00.000Z',
        // A field a future version might add; an older tab must not drop it.
        future_field: { keep: true },
      },
    ],
    attempts: [
      { id: 'a1', quiz_id: 'qv1', attempt: 1, mode: 'test', started: '2026-12-14T10:01:00.000Z', seconds: 42, order: [0], answers: { 0: { choice: 2, at_sec: 30 } }, flags: [], total: 1, status: 'active' },
      { id: 'a2', quiz_id: 'qv1', attempt: 2, mode: 'practice', started: '2026-12-14T11:00:00.000Z', submitted: '2026-12-14T11:01:00.000Z', seconds: 60, order: [0], answers: { 0: { choice: 1, correct: false } }, score: 0, graded: 1, total: 1, status: 'done' },
    ],
    kv: [{ key: 'start', value: { mode: 'practice', timer: 'per30', shuffle: true } }],
  },
};

const FIXTURES: Fixture[] = [V1];

async function writeWithOldSchema(f: Fixture) {
  const old = new Dexie('mashq');
  old.version(f.version).stores(f.stores);
  await old.open();
  for (const [table, rows] of Object.entries(f.rows)) await old.table(table).bulkPut(rows);
  old.close();
}

beforeEach(async () => {
  await Dexie.delete('mashq');
});

describe('stored data survives app updates', () => {
  for (const f of FIXTURES) {
    it(`reads everything written by schema v${f.version}`, async () => {
      await writeWithOldSchema(f);
      const { db } = await import('./db');
      await db.open();
      for (const [table, rows] of Object.entries(f.rows)) {
        const now = await db.table(table).toArray();
        expect(now.length, `${table} row count`).toBe(rows.length);
        for (const row of rows) {
          const key = (row as Record<string, unknown>).id ?? (row as Record<string, unknown>).key;
          expect(await db.table(table).get(key as string), `${table}/${String(key)}`).toEqual(row);
        }
      }
      // Indexes the app relies on still work on old data.
      expect(await db.attempts.where({ quiz_id: 'qv1', status: 'active' }).count()).toBe(1);
      db.close();
    });
  }

  it('never deletes the database when opened', async () => {
    await writeWithOldSchema(V1);
    const { db } = await import('./db');
    await db.open();
    expect(await db.quizzes.count()).toBe(1);
    db.close();
    await db.open();
    expect(await db.quizzes.count()).toBe(1);
    db.close();
  });
});
