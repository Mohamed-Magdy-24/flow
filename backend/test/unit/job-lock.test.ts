import { describe, expect, it } from 'vitest';
import { runExclusive } from '../../src/infrastructure/db/job-lock.js';

/** A fake pool whose lock answer and unlock failure can be chosen. */
function fakePool(opts: { lockGranted: boolean; unlockFails?: boolean }) {
  const sql: string[] = [];
  const released: unknown[] = [];
  const client = {
    query: async (text: string) => {
      sql.push(text);
      if (text.includes('pg_try_advisory_lock')) return { rows: [{ got: opts.lockGranted }] };
      if (text.includes('pg_advisory_unlock') && opts.unlockFails) throw new Error('connection lost');
      return { rows: [] };
    },
    release: (arg?: unknown) => {
      released.push(arg);
    },
  };
  return { pool: { connect: async () => client }, sql, released };
}

describe('exclusive scheduled jobs', () => {
  it('runs the job and releases the lock when this replica wins it', async () => {
    const { pool, sql, released } = fakePool({ lockGranted: true });
    let ran = false;
    const result = await runExclusive(pool as never, 7101n, async () => { ran = true; });
    expect(result).toBe(true);
    expect(ran).toBe(true);
    expect(sql.some((q) => q.includes('pg_advisory_unlock'))).toBe(true);
    expect(released).toEqual([undefined]);
  });

  it('skips the job when another replica holds the lock', async () => {
    const { pool, sql } = fakePool({ lockGranted: false });
    let ran = false;
    const result = await runExclusive(pool as never, 7101n, async () => { ran = true; });
    expect(result).toBe(false);
    expect(ran).toBe(false);
    expect(sql.some((q) => q.includes('pg_advisory_unlock'))).toBe(false);
  });

  it('releases the lock even when the job fails, and passes the error on', async () => {
    const { pool, sql } = fakePool({ lockGranted: true });
    await expect(runExclusive(pool as never, 7102n, async () => { throw new Error('job broke'); })).rejects.toThrow('job broke');
    expect(sql.some((q) => q.includes('pg_advisory_unlock'))).toBe(true);
  });

  it('destroys the pooled connection when the unlock fails, so the lock cannot stay held', async () => {
    const { pool, released } = fakePool({ lockGranted: true, unlockFails: true });
    await runExclusive(pool as never, 7103n, async () => undefined);
    expect(released).toEqual([true]);
  });
});
