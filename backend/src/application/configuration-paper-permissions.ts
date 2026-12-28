import type pg from 'pg';
import { paperPermissionKey, type ConfigPaperPermission } from '../domain/configuration-file.js';
import { directionOf } from '../domain/paper-permissions.js';
import type { TransferChange } from '../infrastructure/repositories/config-transfer-repository.js';

type RecordChange = (
  entity: 'paper_permission',
  key: string,
  action: TransferChange['action'],
  detail?: { [key: string]: unknown },
) => void;

/**
 * The paper rights each person holds (#59), so a copied installation keeps
 * who may create, send, receive and print at each factory instead of
 * silently dropping every right the access screen set. Active accounts
 * only, and the demo tenant never travels: a right touching a demo factory
 * at either end stays behind.
 */
export async function exportPaperPermissions(pool: pg.Pool): Promise<ConfigPaperPermission[]> {
  const rows = await pool.query(
    `SELECT u.email, p.permission, s.code AS site_code, c.code AS counterpart_site_code
       FROM paper_permissions p
       JOIN users u ON u.id = p.user_id AND u.status = 'active'
       JOIN sites s ON s.id = p.site_id AND NOT s.is_demo
       LEFT JOIN sites c ON c.id = p.counterpart_site_id
      WHERE c.id IS NULL OR NOT c.is_demo
      ORDER BY lower(u.email), p.permission, s.code, c.code`,
  );
  return rows.rows.map((x) => ({
    email: x.email as string,
    permission: x.permission as ConfigPaperPermission['permission'],
    siteCode: x.site_code as string,
    counterpartSiteCode: (x.counterpart_site_code as string | null) ?? null,
  }));
}

/**
 * Lands the file's paper rights after the accounts they name. Additive,
 * like every grant in this file: a right the file brings is granted, a
 * right it does not mention is left exactly as it stands — removing
 * rights stays on the access screen, where it is audited per person. A
 * right for a person or factory this installation does not have (or for
 * the demo tenant) is skipped with a warning, never invented. Granting a
 * new right widens what its holder may do, so the privilege classifier
 * reads these grants in the projection and a widening file waits for a
 * checker before this runs for real; the dry run runs the same write and
 * rolls back, so the preview counts are the applied counts.
 */
export async function applyPaperPermissions(
  tx: pg.PoolClient,
  grants: readonly ConfigPaperPermission[],
  factories: Map<string, { id: string }>,
  grantedBy: string,
  record: RecordChange,
  warnings: string[],
): Promise<void> {
  if (grants.length === 0) return;
  const users = new Map<string, string>(
    (await tx.query("SELECT id, lower(email) AS email FROM users WHERE status <> 'deleted'")).rows
      .map((x) => [x.email as string, x.id as string]),
  );
  const demo = new Set<string>(
    (await tx.query('SELECT code FROM sites WHERE is_demo')).rows.map((x) => x.code as string),
  );
  const held = new Set<string>(
    (await tx.query(
      `SELECT lower(u.email) AS email, p.permission, s.code AS site_code, c.code AS counterpart_site_code
         FROM paper_permissions p
         JOIN users u ON u.id = p.user_id
         JOIN sites s ON s.id = p.site_id
         LEFT JOIN sites c ON c.id = p.counterpart_site_id`,
    )).rows.map((x) => paperPermissionKey({
      email: x.email as string,
      permission: x.permission as ConfigPaperPermission['permission'],
      siteCode: x.site_code as string,
      counterpartSiteCode: (x.counterpart_site_code as string | null) ?? null,
    })),
  );
  for (const grant of grants) {
    const key = paperPermissionKey(grant);
    const userId = users.get(grant.email.toLowerCase());
    if (!userId) {
      warnings.push(`Paper right ${key} skipped: this installation has no account ${grant.email}`);
      record('paper_permission', key, 'skipped', { reason: 'unknown account' });
      continue;
    }
    const ends = [grant.siteCode, ...(grant.counterpartSiteCode ? [grant.counterpartSiteCode] : [])];
    const missing = ends.find((code) => !factories.has(code) || demo.has(code));
    if (missing) {
      warnings.push(`Paper right ${key} skipped: the file has no factory ${missing}`);
      record('paper_permission', key, 'skipped', { reason: 'unknown factory' });
      continue;
    }
    if (held.has(key)) {
      record('paper_permission', key, 'unchanged');
      continue;
    }
    await tx.query(
      `INSERT INTO paper_permissions (user_id, permission, direction, site_id, counterpart_site_id, granted_by)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
      [
        userId,
        grant.permission,
        directionOf(grant.permission),
        factories.get(grant.siteCode)!.id,
        grant.counterpartSiteCode ? factories.get(grant.counterpartSiteCode)!.id : null,
        grantedBy,
      ],
    );
    held.add(key);
    record('paper_permission', key, 'created');
  }
}
