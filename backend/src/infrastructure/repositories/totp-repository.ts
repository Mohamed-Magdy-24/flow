import type { Db } from '../db/pool.js';

export interface TotpRecord {
  secretSealed: string | null;
  pendingSecretSealed: string | null;
  pendingExpiresAt: Date | null;
  enabledAt: Date | null;
  lastCounter: number | null;
}

export interface TotpChallenge {
  userId: string;
  attempts: number;
  expiresAt: Date;
}

/** The second factor's rows: the sealed secret, the hashed recovery codes, the sign-in challenges. */
export class TotpRepository {
  async find(db: Db, userId: string): Promise<TotpRecord | null> {
    const r = await db.query(
      'SELECT secret_sealed, pending_secret_sealed, pending_expires_at, enabled_at, last_counter FROM user_totp WHERE user_id = $1',
      [userId],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      secretSealed: row.secret_sealed,
      pendingSecretSealed: row.pending_secret_sealed,
      pendingExpiresAt: row.pending_expires_at,
      enabledAt: row.enabled_at,
      lastCounter: row.last_counter === null ? null : Number(row.last_counter),
    };
  }

  /** Starts (or restarts) enrollment: the pending secret replaces any earlier unconfirmed one. */
  async setPending(db: Db, userId: string, pendingSecretSealed: string, expiresAt: Date): Promise<void> {
    await db.query(
      `INSERT INTO user_totp (user_id, pending_secret_sealed, pending_expires_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET pending_secret_sealed = $2, pending_expires_at = $3, updated_at = now()`,
      [userId, pendingSecretSealed, expiresAt],
    );
  }

  /** Confirms enrollment: the pending secret becomes the live one and the confirming counter is spent. */
  async confirm(db: Db, userId: string, counter: number): Promise<void> {
    await db.query(
      `UPDATE user_totp
          SET secret_sealed = pending_secret_sealed, pending_secret_sealed = NULL, pending_expires_at = NULL,
              enabled_at = now(), last_counter = $2, updated_at = now()
        WHERE user_id = $1`,
      [userId, counter],
    );
  }

  /** Records the newest accepted counter. Only ever moves forward, so a replay stays refused. */
  async spendCounter(db: Db, userId: string, counter: number): Promise<void> {
    await db.query(
      'UPDATE user_totp SET last_counter = $2, updated_at = now() WHERE user_id = $1 AND (last_counter IS NULL OR last_counter < $2)',
      [userId, counter],
    );
  }

  /** Removes the second factor whole: secret, pending enrollment and every recovery code. */
  async clear(db: Db, userId: string): Promise<void> {
    await db.query('DELETE FROM totp_recovery_codes WHERE user_id = $1', [userId]);
    await db.query('DELETE FROM totp_login_challenges WHERE user_id = $1', [userId]);
    await db.query('DELETE FROM user_totp WHERE user_id = $1', [userId]);
  }

  /** Replaces the recovery codes with a fresh set. The old ones stop working in the same write. */
  async replaceRecoveryCodes(db: Db, userId: string, codeHashes: string[]): Promise<void> {
    await db.query('DELETE FROM totp_recovery_codes WHERE user_id = $1', [userId]);
    for (const hash of codeHashes) {
      await db.query('INSERT INTO totp_recovery_codes (user_id, code_hash) VALUES ($1, $2)', [userId, hash]);
    }
  }

  /** Spends one recovery code. True only when an unused code with that hash was there to spend. */
  async spendRecoveryCode(db: Db, userId: string, codeHash: string): Promise<boolean> {
    const r = await db.query(
      'UPDATE totp_recovery_codes SET used_at = now() WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL',
      [userId, codeHash],
    );
    return (r.rowCount ?? 0) > 0;
  }

  async recoveryCodesLeft(db: Db, userId: string): Promise<number> {
    const r = await db.query<{ n: string }>(
      'SELECT count(*) AS n FROM totp_recovery_codes WHERE user_id = $1 AND used_at IS NULL',
      [userId],
    );
    return Number(r.rows[0]?.n ?? 0);
  }

  async createChallenge(db: Db, tokenHash: string, userId: string, expiresAt: Date): Promise<void> {
    // One live challenge per account: a new password sign-in replaces the earlier unfinished one,
    // and expired rows for the account go with it.
    await db.query('DELETE FROM totp_login_challenges WHERE user_id = $1', [userId]);
    await db.query('INSERT INTO totp_login_challenges (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [
      tokenHash,
      userId,
      expiresAt,
    ]);
  }

  async findChallenge(db: Db, tokenHash: string): Promise<TotpChallenge | null> {
    const r = await db.query('SELECT user_id, attempts, expires_at FROM totp_login_challenges WHERE token_hash = $1', [tokenHash]);
    const row = r.rows[0];
    return row ? { userId: row.user_id, attempts: row.attempts, expiresAt: row.expires_at } : null;
  }

  /**
   * The challenge row, locked for the transaction. Two requests presenting the same challenge at
   * once queue here: the first spends or kills it, the second finds it gone and is refused.
   */
  async findChallengeForUpdate(db: Db, tokenHash: string): Promise<TotpChallenge | null> {
    const r = await db.query(
      'SELECT user_id, attempts, expires_at FROM totp_login_challenges WHERE token_hash = $1 FOR UPDATE',
      [tokenHash],
    );
    const row = r.rows[0];
    return row ? { userId: row.user_id, attempts: row.attempts, expiresAt: row.expires_at } : null;
  }

  /** Counts one failed code against the challenge and returns the new count. */
  async registerChallengeFailure(db: Db, tokenHash: string): Promise<number> {
    const r = await db.query<{ attempts: number }>(
      'UPDATE totp_login_challenges SET attempts = attempts + 1 WHERE token_hash = $1 RETURNING attempts',
      [tokenHash],
    );
    return r.rows[0]?.attempts ?? Number.MAX_SAFE_INTEGER;
  }

  /** Deletes up to `limit` expired challenges. Returns the count. */
  async purgeExpiredChallenges(db: Db, limit: number): Promise<number> {
    const r = await db.query(
      `DELETE FROM totp_login_challenges WHERE token_hash IN (
         SELECT token_hash FROM totp_login_challenges WHERE expires_at < now() LIMIT $1)`,
      [limit],
    );
    return r.rowCount ?? 0;
  }

  async deleteChallenge(db: Db, tokenHash: string): Promise<void> {
    await db.query('DELETE FROM totp_login_challenges WHERE token_hash = $1', [tokenHash]);
  }
}
