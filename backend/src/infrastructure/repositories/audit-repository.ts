import type { Db } from '../db/pool.js';
import { GENESIS_HASH, chainHash, type AuditEntryInput } from '../security/audit-hash.js';
import { escapeLike } from '../db/like.js';
import { resolveScopeSiteIds, type SiteScope } from '../../domain/site-scope.js';

const AUDIT_LOCK_KEY = 727_002;


export interface AuditListFilters {
  user?: string;
  document?: string;
  /** Factories the reader may see, as a typed scope: a denied factory's entries stay out. Entries with no factory need an open-ended scope. */
  scope: SiteScope;
}

/** The factory an audit entry belongs to, worked out from what it is about. NULL when the entity has no factory. */
const SITE_OF_ENTITY = `CASE $2::text
  WHEN 'document' THEN (SELECT site_id FROM documents WHERE id = $3)
  WHEN 'chat_message' THEN (SELECT d.site_id FROM chat_messages m JOIN documents d ON d.id = m.document_id WHERE m.id = $3)
  WHEN 'attachment' THEN (SELECT d.site_id FROM attachments t JOIN documents d ON d.id = t.document_id WHERE t.id = $3)
  WHEN 'archive_item' THEN (SELECT site_id FROM archive_items WHERE id = $3)
  WHEN 'site' THEN (SELECT id FROM sites WHERE id = $3)
  WHEN 'delegation' THEN (SELECT dp.site_id FROM delegations g JOIN users u ON u.id = g.delegator_id JOIN departments dp ON dp.id = u.department_id WHERE g.id = $3)
  WHEN 'user' THEN (SELECT dp.site_id FROM users u JOIN departments dp ON dp.id = u.department_id WHERE u.id = $3)
  WHEN 'user_access' THEN (SELECT dp.site_id FROM users u JOIN departments dp ON dp.id = u.department_id WHERE u.id = $3)
  WHEN 'user_roles' THEN (SELECT dp.site_id FROM users u JOIN departments dp ON dp.id = u.department_id WHERE u.id = $3)
  WHEN 'user_sites' THEN (SELECT dp.site_id FROM users u JOIN departments dp ON dp.id = u.department_id WHERE u.id = $3)
  WHEN 'user_capabilities' THEN (SELECT dp.site_id FROM users u JOIN departments dp ON dp.id = u.department_id WHERE u.id = $3)
  WHEN 'user_paper_permissions' THEN (SELECT dp.site_id FROM users u JOIN departments dp ON dp.id = u.department_id WHERE u.id = $3)
  ELSE NULL END`;

export interface AuditListItem {
  seq: number;
  actorName: string | null;
  actorEmail: string | null;
  entity: string;
  entityId: string | null;
  action: string;
  before: unknown;
  after: unknown;
  at: string;
  documentNumber: string | null;
}

export class AuditRepository {
  /** Appends to the hash chain. Must run inside a transaction so the lock and insert are atomic. */
  async append(tx: Db, entry: AuditEntryInput): Promise<void> {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [AUDIT_LOCK_KEY]);
    const last = await tx.query<{ hash: string }>('SELECT hash FROM audit_log ORDER BY seq DESC LIMIT 1');
    const prev = last.rows[0]?.hash ?? GENESIS_HASH;
    const at = new Date().toISOString();
    await tx.query(
      `INSERT INTO audit_log (actor_id, entity, entity_id, action, before, after, at, prev_hash, hash, site_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, COALESCE($10::uuid, ${SITE_OF_ENTITY}))`,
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
        entry.siteId ?? null,
      ],
    );
  }

  /** Read-only listing for the audit log screen. Never touches the chain lock. */
  async list(
    db: Db,
    filters: AuditListFilters,
    page: { limit: number; offset: number },
  ): Promise<{ items: AuditListItem[]; total: number }> {
    const resolved = await resolveScopeSiteIds(db, filters.scope);
    const res = await db.query(
      `SELECT a.seq, a.entity, a.entity_id, a.action, a.before, a.after, a.at,
              u.full_name AS actor_name, u.email AS actor_email,
              d.number AS document_number,
              count(*) OVER () AS total
       FROM audit_log a
       LEFT JOIN users u ON u.id = a.actor_id
       LEFT JOIN documents d ON a.entity = 'document' AND d.id = a.entity_id
       WHERE ($1::text IS NULL OR u.full_name ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%')
         AND ($2::text IS NULL OR d.number ILIKE '%' || $2 || '%' OR a.entity_id::text = $2)
         AND ($5::boolean OR a.site_id = ANY($6::uuid[]) OR ($7::boolean AND a.site_id IS NULL))
       ORDER BY a.seq DESC
       LIMIT $3 OFFSET $4`,
      [
        filters.user ? escapeLike(filters.user) : null,
        filters.document ? escapeLike(filters.document) : null,
        page.limit,
        page.offset,
        resolved === null,
        resolved ?? [],
        filters.scope.kind !== 'sites',
      ],
    );
    const items = res.rows.map((r) => ({
      seq: Number(r.seq),
      actorName: r.actor_name,
      actorEmail: r.actor_email,
      entity: r.entity,
      entityId: r.entity_id,
      action: r.action,
      before: r.before,
      after: r.after,
      at: new Date(r.at).toISOString(),
      documentNumber: r.document_number,
    }));
    return { items, total: res.rows.length ? Number(res.rows[0].total) : 0 };
  }
}
