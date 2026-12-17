import { IDEMPOTENCY_RETENTION_HOURS } from '../../domain/idempotency.js';
import type { Db } from '../db/pool.js';

/** A stored idempotent response: what the first request answered, kept for replay. */
export interface StoredIdempotentResponse {
  readonly requestHash: string;
  readonly responseStatus: number;
  readonly responseBody: unknown;
}

/**
 * The claim rows behind HTTP Idempotency-Key (migration 097).
 *
 * The claim is written inside the transaction that does the work, so the
 * paper and its replayable response commit together or not at all. A second
 * transaction claiming the same (account, key) waits on the primary key
 * until the first commits, then fails with a unique violation and rolls its
 * own work back; the caller then reads the stored response and replays it.
 * There is no window in which the work committed but the response was not
 * stored, which is the window a claim-then-work design cannot close.
 */
export class IdempotencyRepository {
  /** The unexpired stored response for this account and key, or null when there is none. */
  async find(db: Db, userId: string, key: string): Promise<StoredIdempotentResponse | null> {
    const r = await db.query<{ request_hash: string; response_status: number | null; response_body: unknown }>(
      `SELECT request_hash, response_status, response_body
         FROM http_idempotency_keys
        WHERE user_id = $1 AND idempotency_key = $2 AND expires_at > now()`,
      [userId, key],
    );
    const row = r.rows[0];
    // A row without a response is a claim still inside its transaction; it is
    // never visible to another transaction, so this only guards the shape.
    if (!row || row.response_status === null) return null;
    return { requestHash: row.request_hash, responseStatus: row.response_status, responseBody: row.response_body };
  }

  /**
   * Claims the key inside the caller's transaction. An expired row for the
   * same key is removed first, so a key reused after its retention window
   * starts a fresh request instead of colliding with its own history.
   */
  async claim(
    tx: Db,
    input: { userId: string; key: string; method: string; path: string; requestHash: string },
  ): Promise<void> {
    await tx.query(
      'DELETE FROM http_idempotency_keys WHERE user_id = $1 AND idempotency_key = $2 AND expires_at <= now()',
      [input.userId, input.key],
    );
    await tx.query(
      `INSERT INTO http_idempotency_keys
         (user_id, idempotency_key, method, path, request_hash, expires_at)
       VALUES ($1, $2, $3, $4, $5, now() + make_interval(hours => $6))`,
      [input.userId, input.key, input.method, input.path, input.requestHash, IDEMPOTENCY_RETENTION_HOURS],
    );
  }

  /** Completes the claim with the response to replay, still inside the caller's transaction. */
  async complete(
    tx: Db,
    input: { userId: string; key: string; responseStatus: number; responseBody: unknown; documentId: string },
  ): Promise<void> {
    await tx.query(
      `UPDATE http_idempotency_keys
          SET response_status = $3, response_body = $4, document_id = $5
        WHERE user_id = $1 AND idempotency_key = $2`,
      [input.userId, input.key, input.responseStatus, JSON.stringify(input.responseBody), input.documentId],
    );
  }

  /** Deletes expired claims in one bounded batch; returns how many went. */
  async purgeExpired(db: Db, limit: number): Promise<number> {
    const r = await db.query(
      `DELETE FROM http_idempotency_keys
        WHERE ctid IN (SELECT ctid FROM http_idempotency_keys WHERE expires_at <= now() LIMIT $1)`,
      [limit],
    );
    return r.rowCount ?? 0;
  }
}
