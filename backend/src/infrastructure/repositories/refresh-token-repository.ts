import type { Db } from '../db/pool.js';

export interface StoredRefresh {
  id: string;
  userId: string;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export class RefreshTokenRepository {
  async insert(db: Db, p: { userId: string; familyId: string; tokenHash: string; ttlDays: number }): Promise<void> {
    await db.query(
      `INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at)
       VALUES ($1, $2, $3, now() + make_interval(days => $4))`,
      [p.userId, p.familyId, p.tokenHash, p.ttlDays],
    );
  }

  async findForUpdate(db: Db, tokenHash: string): Promise<StoredRefresh | null> {
    const r = await db.query(
      'SELECT id, user_id, family_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE',
      [tokenHash],
    );
    const row = r.rows[0];
    return row
      ? { id: row.id, userId: row.user_id, familyId: row.family_id, expiresAt: row.expires_at, revokedAt: row.revoked_at }
      : null;
  }

  /** When the sign-in that started this family happened (the first token of the family). */
  async familyStartedAt(db: Db, familyId: string): Promise<Date | null> {
    const r = await db.query<{ started: Date | null }>('SELECT min(created_at) AS started FROM refresh_tokens WHERE family_id = $1', [familyId]);
    return r.rows[0]?.started ?? null;
  }

  async revoke(db: Db, id: string): Promise<void> {
    await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [id]);
  }

  async revokeAllForUser(db: Db, userId: string, exceptFamilyId: string | null): Promise<void> {
    await db.query(
      'UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL AND ($2::uuid IS NULL OR family_id <> $2)',
      [userId, exceptFamilyId],
    );
  }

  async revokeUserFamily(db: Db, userId: string, familyId: string): Promise<number> {
    const r = await db.query(
      'UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND family_id = $2 AND revoked_at IS NULL',
      [userId, familyId],
    );
    return r.rowCount ?? 0;
  }

  /** Sessions that can still refresh: one row per sign-in (family), newest activity first. */
  async activeSessions(db: Db, userId: string, limit: number): Promise<{ familyId: string; startedAt: Date; lastActiveAt: Date }[]> {
    const r = await db.query(
      `SELECT family_id, min(created_at) AS started_at, max(created_at) AS last_active_at
         FROM refresh_tokens WHERE user_id = $1
        GROUP BY family_id
       HAVING bool_or(revoked_at IS NULL AND expires_at > now())
        ORDER BY max(created_at) DESC
        LIMIT $2`,
      [userId, limit],
    );
    return r.rows.map((row) => ({ familyId: row.family_id, startedAt: row.started_at, lastActiveAt: row.last_active_at }));
  }

  /**
   * Deletes up to `limit` refresh tokens that expired, or were revoked, more than `days` ago. Such rows can no
   * longer be used, so the table does not grow forever. Returns how many rows were deleted.
   */
  async purgeOld(db: Db, days: number, limit: number): Promise<number> {
    const r = await db.query(
      `DELETE FROM refresh_tokens WHERE id IN (
         SELECT id FROM refresh_tokens
          WHERE expires_at < now() - make_interval(days => $1)
             OR (revoked_at IS NOT NULL AND revoked_at < now() - make_interval(days => $1))
          LIMIT $2)`,
      [days, limit],
    );
    return r.rowCount ?? 0;
  }

  /** True while the sign-in still has a token that can refresh. A logged-out or reused family has none. */
  async familyHasLiveToken(db: Db, familyId: string): Promise<boolean> {
    const r = await db.query('SELECT 1 FROM refresh_tokens WHERE family_id = $1 AND revoked_at IS NULL AND expires_at > now() LIMIT 1', [familyId]);
    return (r.rowCount ?? 0) > 0;
  }

  async revokeFamily(db: Db, familyId: string): Promise<void> {
    await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [familyId]);
  }
}
