import { isScaleOwner } from '../../domain/slice-b.js';
import type pg from 'pg';

/**
 * Runs a scheduled job only on the replica that wins a session-level Postgres advisory lock. Each replica
 * ticks on its own timer; the replicas that lose the lock skip this tick. The lock lives on one pooled
 * connection and is released in `finally`. A connection whose unlock fails is destroyed, so the lock
 * cannot stay held by a pooled connection.
 *
 * Returns false when another replica holds the lock (the job did not run), true when the job ran.
 */
export async function runExclusive(pool: Pick<pg.Pool, 'connect'>, lockKey: bigint, job: () => Promise<void>): Promise<boolean> { if(!isScaleOwner(process.env)) return false;
  const client = await pool.connect();
  let unlockFailed = false;
  try {
    const got = await client.query<{ got: boolean }>('SELECT pg_try_advisory_lock($1::bigint) AS got', [lockKey.toString()]);
    if (!got.rows[0]?.got) return false;
    try {
      await job();
    } finally {
      try {
        await client.query('SELECT pg_advisory_unlock($1::bigint)', [lockKey.toString()]);
      } catch {
        unlockFailed = true;
      }
    }
    return true;
  } finally {
    client.release(unlockFailed || undefined);
  }
}

/** One fixed key per scheduled job, shared by every replica of the app. */
export const JOB_LOCK = {
  slaSweep: 7_101n,
  retentionPurge: 7_102n,
  autoArchive: 7_103n,
  deadlineSweep: 7_104n,
  integrationDispatch: 7_105n,
  automationDispatch: 7_106n,
  pushDispatch: 7_107n,
  recurringPapers: 7_108n,
  imapPoll: 7_109n,
} as const;
