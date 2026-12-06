import type { Db } from '../db/pool.js';

/**
 * Access tokens that were revoked before they expired (sign-out, a session ended, a password change, a reuse).
 * An entry only matters until the token's own expiry, so it is kept no longer than that.
 */
export class AccessRevocationRepository {
  /** True while the token id is on the list and its own expiry has not passed. `now` is the caller's clock. */
  async isRevoked(db: Db, jti: string, now: Date): Promise<boolean> {
    const r = await db.query('SELECT 1 FROM revoked_access_tokens WHERE jti = $1 AND expires_at > $2 LIMIT 1', [jti, now]);
    return (r.rowCount ?? 0) > 0;
  }

  /** Deletes up to `limit` entries whose token has expired on its own. Returns how many were deleted. */
  async purgeExpired(db: Db, limit: number, now: Date): Promise<number> {
    const r = await db.query(
      `DELETE FROM revoked_access_tokens WHERE jti IN (
         SELECT jti FROM revoked_access_tokens WHERE expires_at <= $1 LIMIT $2)`,
      [now, limit],
    );
    return r.rowCount ?? 0;
  }
}
