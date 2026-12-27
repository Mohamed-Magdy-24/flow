import type pg from 'pg';
import type { PaperGrant, PaperPermissionKind } from '../../domain/paper-permissions.js';

/** A right together with the factory codes, so a screen never has to join them itself. */
export interface PaperGrantRow extends PaperGrant {
  siteCode: string;
  counterpartSiteCode: string | null;
  grantedByName: string | null;
  createdAt: string;
}

type Db = pg.Pool | pg.PoolClient;

/** Reads and replaces the paper rights of one account at a time. */
export class PaperPermissionRepository {
  /** The permission kinds, in the order the access screen shows them. */
  async kinds(db: Db): Promise<PaperPermissionKind[]> {
    const r = await db.query('SELECT code, direction, position FROM paper_permission_kinds ORDER BY position, code');
    return r.rows.map((x) => ({ code: x.code as string, direction: x.direction as PaperPermissionKind['direction'], position: x.position as number }));
  }

  async listFor(db: Db, userId: string): Promise<PaperGrantRow[]> {
    const r = await db.query(
      `SELECT p.permission, p.site_id, p.counterpart_site_id, p.created_at,
              s.code AS site_code, c.code AS counterpart_site_code, u.full_name AS granted_by_name
       FROM paper_permissions p
       JOIN sites s ON s.id = p.site_id
       LEFT JOIN sites c ON c.id = p.counterpart_site_id
       LEFT JOIN users u ON u.id = p.granted_by
       WHERE p.user_id = $1
       ORDER BY p.permission, s.code, c.code`,
      [userId],
    );
    return r.rows.map(toRow);
  }

  /** The rights of several accounts in one read, grouped by account. */
  async listForUsers(db: Db, userIds: readonly string[]): Promise<Map<string, PaperGrantRow[]>> {
    const out = new Map<string, PaperGrantRow[]>();
    if (userIds.length === 0) return out;
    const r = await db.query(
      `SELECT p.user_id, p.permission, p.site_id, p.counterpart_site_id, p.created_at,
              s.code AS site_code, c.code AS counterpart_site_code, u.full_name AS granted_by_name
       FROM paper_permissions p
       JOIN sites s ON s.id = p.site_id
       LEFT JOIN sites c ON c.id = p.counterpart_site_id
       LEFT JOIN users u ON u.id = p.granted_by
       WHERE p.user_id = ANY($1::uuid[])
       ORDER BY p.permission, s.code, c.code`,
      [[...userIds]],
    );
    for (const row of r.rows) {
      const list = out.get(row.user_id as string) ?? [];
      list.push(toRow(row));
      out.set(row.user_id as string, list);
    }
    return out;
  }

  /** Replaces every right the account holds. The caller has already checked and normalised them. */
  async replace(tx: Db, userId: string, grants: readonly PaperGrant[], grantedBy: string): Promise<void> {
    await tx.query('DELETE FROM paper_permissions WHERE user_id = $1', [userId]);
    await this.insert(tx, userId, grants, grantedBy);
  }

  /** Adds rights, leaving the ones already there alone. */
  async insert(db: Db, userId: string, grants: readonly PaperGrant[], grantedBy: string | null): Promise<void> {
    for (const g of grants) {
      const direction = g.counterpartSiteId === null ? 'site' : 'route';
      await db.query(
        `INSERT INTO paper_permissions (user_id, permission, direction, site_id, counterpart_site_id, granted_by)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT DO NOTHING`,
        [userId, g.permission, direction, g.siteId, g.counterpartSiteId, grantedBy],
      );
    }
  }

  /** Drops every right held in a factory the account no longer has, on either end of a route. */
  async keepOnlySites(tx: Db, userId: string, siteIds: readonly string[]): Promise<void> {
    await tx.query('DELETE FROM paper_permissions WHERE user_id = $1 AND (NOT (site_id = ANY($2::uuid[])) OR (counterpart_site_id IS NOT NULL AND NOT (counterpart_site_id = ANY($2::uuid[]))))', [userId, [...siteIds]]);
  }

  /** Every right the account holds, in the plain shape the principal carries. */
  async grantsOf(db: Db, userId: string): Promise<PaperGrant[]> {
    const r = await db.query('SELECT permission, site_id, counterpart_site_id FROM paper_permissions WHERE user_id = $1', [userId]);
    return r.rows.map((x) => ({ permission: x.permission as string, siteId: x.site_id as string, counterpartSiteId: (x.counterpart_site_id as string | null) ?? null }));
  }
}

function toRow(x: {[key: string]: unknown}): PaperGrantRow {
  return {
    permission: x.permission as string,
    siteId: x.site_id as string,
    counterpartSiteId: (x.counterpart_site_id as string | null) ?? null,
    siteCode: x.site_code as string,
    counterpartSiteCode: (x.counterpart_site_code as string | null) ?? null,
    grantedByName: (x.granted_by_name as string | null) ?? null,
    createdAt: (x.created_at as Date).toISOString(),
  };
}
