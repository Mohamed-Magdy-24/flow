import type { Db } from '../db/pool.js';
import { GENESIS_HASH, chainHash, type AuditEntryInput } from '../security/audit-hash.js';

const AUDIT_LOCK_KEY = 727_002;

export class AuditRepository {
  /** Appends to the hash chain. Must run inside a transaction so the lock and insert are atomic. */
  async append(tx: Db, entry: AuditEntryInput): Promise<void> {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [AUDIT_LOCK_KEY]);
    const last = await tx.query<{ hash: string }>('SELECT hash FROM audit_log ORDER BY seq DESC LIMIT 1');
    const prev = last.rows[0]?.hash ?? GENESIS_HASH;
    const at = new Date().toISOString();
    await tx.query(
      `INSERT INTO audit_log (actor_id, entity, entity_id, action, before, after, at, prev_hash, hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        entry.actorId,
        entry.entity,
        entry.entityId,
        entry.action,
        JSON.stringify(entry.before ?? null),
        JSON.stringify(entry.after ?? null),
        at,
        prev,
        chainHash(prev, entry, at),
      ],
    );
  }
}
