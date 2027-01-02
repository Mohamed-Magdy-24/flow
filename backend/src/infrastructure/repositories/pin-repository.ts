import type { Db } from '../db/pool.js';

export interface PinRecord {
  pinHash: string;
  failedAttempts: number;
  lockedUntil: Date | null;
}

export interface PinChallenge {
  userId: string;
  attempts: number;
  expiresAt: Date;
}

/**
 * The PIN's rows: the hash, the wrong-attempt count with its lock, and the short-lived challenge a
 * password sign-in leaves behind until the PIN arrives. The reads go through the definer accessors
 * in migration 148, which answer only for the account itself or the system, so the hash is not
 * reachable from an ordinary query.
 */
export class PinRepository {
  async find(db: Db, userId: string): Promise<PinRecord | null> {
    const r = await db.query('SELECT pin_hash, failed_attempts, locked_until FROM flow_pin_record($1)', [userId]);
    const row = r.rows[0];
    if (!row) return null;
    return {
      pinHash: row.pin_hash,
      failedAttempts: Number(row.failed_attempts),
      lockedUntil: row.locked_until ? new Date(row.locked_until) : null,
    };
  }

  async set(db: Db, userId: string, pinHash: string): Promise<void> {
    await db.query('SELECT flow_pin_set($1, $2)', [userId, pinHash]);
  }

  async clear(db: Db, userId: string): Promise<void> {
    await db.query('SELECT flow_pin_clear($1)', [userId]);
  }

  /** Counts one wrong PIN and returns the state after it, locking the account when the count runs out. */
  async recordFailure(db: Db, userId: string, maxAttempts: number, lockMinutes: number): Promise<PinRecord> {
    const r = await db.query('SELECT failed_attempts, locked_until FROM flow_pin_fail($1, $2, $3)', [userId, maxAttempts, lockMinutes]);
    const row = r.rows[0];
    return {
      pinHash: '',
      failedAttempts: Number(row?.failed_attempts ?? 0),
      lockedUntil: row?.locked_until ? new Date(row.locked_until) : null,
    };
  }

  async clearFailures(db: Db, userId: string): Promise<void> {
    await db.query('SELECT flow_pin_clear_failures($1)', [userId]);
  }

  async createChallenge(db: Db, tokenHash: string, userId: string, expiresAt: Date): Promise<void> {
    await db.query(
      'INSERT INTO pin_login_challenges (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
      [tokenHash, userId, expiresAt],
    );
  }

  async findChallenge(db: Db, tokenHash: string): Promise<PinChallenge | null> {
    const r = await db.query('SELECT user_id, attempts, expires_at FROM flow_pin_challenge_by_hash($1, false)', [tokenHash]);
    const row = r.rows[0];
    return row ? { userId: row.user_id, attempts: Number(row.attempts), expiresAt: new Date(row.expires_at) } : null;
  }

  /** The same challenge, locked, so two presentations of one challenge cannot both be accepted. */
  async findChallengeForUpdate(db: Db, tokenHash: string): Promise<PinChallenge | null> {
    const r = await db.query('SELECT user_id, attempts, expires_at FROM flow_pin_challenge_by_hash($1, true)', [tokenHash]);
    const row = r.rows[0];
    return row ? { userId: row.user_id, attempts: Number(row.attempts), expiresAt: new Date(row.expires_at) } : null;
  }

  async failChallenge(db: Db, tokenHash: string): Promise<number> {
    const r = await db.query('SELECT flow_pin_challenge_fail($1) AS attempts', [tokenHash]);
    return Number(r.rows[0]?.attempts ?? 0);
  }

  async deleteChallenge(db: Db, tokenHash: string): Promise<void> {
    await db.query('SELECT flow_pin_challenge_delete($1)', [tokenHash]);
  }

  /** The sweep: challenges nobody came back for are not worth keeping. */
  async purgeExpiredChallenges(db: Db, limit: number): Promise<number> {
    const r = await db.query(
      `DELETE FROM pin_login_challenges WHERE ctid IN (
         SELECT ctid FROM pin_login_challenges WHERE expires_at < now() LIMIT $1)`,
      [limit],
    );
    return r.rowCount ?? 0;
  }
}
