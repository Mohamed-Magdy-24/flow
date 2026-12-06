import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { chunks, NOTIFY_IDS_PER_CHUNK, NotificationRepository } from '../../src/infrastructure/repositories/notification-repository.js';
import { REALTIME_CHANNEL } from '../../src/shared/constants.js';
import type { Db } from '../../src/infrastructure/db/pool.js';

type Call = { sql: string; params: unknown[] };

/** A fake database: the batched INSERT "lands" for every user id in its first parameter; other statements are recorded. */
function fakeDb(): { db: Db; calls: Call[] } {
  const calls: Call[] = [];
  const db = {
    query: async (sql: string, params: unknown[] = []) => {
      calls.push({ sql, params });
      if (sql.includes('INSERT INTO notifications')) {
        return { rows: (params[0] as string[]).map((user_id) => ({ user_id })) };
      }
      return { rows: [] };
    },
  } as unknown as Db;
  return { db, calls };
}

describe('notification fan-out', () => {
  it('sends one pg_notify per chunk, with real uuid payloads each under the 8000-byte limit', async () => {
    const userIds = Array.from({ length: 250 }, () => randomUUID());
    const { db, calls } = fakeDb();
    await new NotificationRepository().insertMany(
      db,
      userIds.map((userId) => ({ userId, documentId: null, event: 'chat', payload: {} })),
    );

    const notifies = calls.filter((c) => c.sql.includes('pg_notify'));
    expect(notifies.length).toBe(3);
    expect(notifies.map((c) => c.params[0])).toEqual([REALTIME_CHANNEL, REALTIME_CHANNEL, REALTIME_CHANNEL]);

    const sizes = notifies.map((c) => Buffer.byteLength(String(c.params[1]), 'utf8'));
    for (const size of sizes) expect(size).toBeLessThan(8000);

    const sent = notifies.flatMap((c) => (JSON.parse(String(c.params[1])) as { userIds: string[] }).userIds);
    expect(sent.length).toBe(250);
    expect(new Set(sent)).toEqual(new Set(userIds));
    expect(notifies.map((c) => (JSON.parse(String(c.params[1])) as { userIds: string[] }).userIds.length)).toEqual([
      NOTIFY_IDS_PER_CHUNK,
      NOTIFY_IDS_PER_CHUNK,
      50,
    ]);
  });

  it('writes the whole fan-out in one INSERT with parallel arrays', async () => {
    const userIds = Array.from({ length: 250 }, () => randomUUID());
    const { db, calls } = fakeDb();
    await new NotificationRepository().insertMany(
      db,
      userIds.map((userId, i) => ({ userId, documentId: i % 2 === 0 ? null : randomUUID(), event: 'approval', payload: { i } })),
    );

    const inserts = calls.filter((c) => c.sql.includes('INSERT INTO notifications'));
    expect(inserts.length).toBe(1);
    const [ids, docs, events, payloads] = inserts[0]!.params as unknown[][];
    expect(ids).toEqual(userIds);
    expect(docs?.length).toBe(250);
    expect(events?.every((e) => e === 'approval')).toBe(true);
    expect(JSON.parse(String(payloads?.[3]))).toEqual({ i: 3 });
  });

  it('sends no pg_notify when no notification landed', async () => {
    const calls: Call[] = [];
    const db = {
      query: async (sql: string, params: unknown[] = []) => {
        calls.push({ sql, params });
        return { rows: [] };
      },
    } as unknown as Db;
    await new NotificationRepository().insertMany(db, [{ userId: randomUUID(), documentId: null, event: 'chat', payload: {} }]);
    expect(calls.some((c) => c.sql.includes('pg_notify'))).toBe(false);
  });

  it('splits recipient lists into the expected chunk sizes', () => {
    expect(chunks([], 100)).toEqual([]);
    expect(chunks([1, 2], 2)).toEqual([[1, 2]]);
    expect(chunks(Array.from({ length: 250 }, (_, i) => i), NOTIFY_IDS_PER_CHUNK).map((c) => c.length)).toEqual([100, 100, 50]);
  });
});
