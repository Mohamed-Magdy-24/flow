import type pg from 'pg';
import { forbidden, notFound } from '../shared/errors.js';
import { visibleSiteIds, type Principal } from '../domain/authorization.js';

/** A reader who sees every factory is unrestricted; anyone else (an admin capability granted to a one-factory account) is held to their factories. */
export async function assertUserInScope(db: pg.Pool | pg.PoolClient, p: Principal, userId: string): Promise<void> {
  const vis = visibleSiteIds(p);
  if (vis === 'all' || userId === p.id) return;
  const r = await db.query(
    `SELECT 1 FROM users u LEFT JOIN departments d ON d.id = u.department_id
     WHERE u.id = $1 AND (d.site_id = ANY($2::uuid[]) OR EXISTS (SELECT 1 FROM user_sites s WHERE s.user_id = u.id AND s.site_id = ANY($2::uuid[])))`,
    [userId, [...vis]],
  );
  if (r.rows.length === 0) throw notFound('User not found');
}

export function assertSitesInScope(p: Principal, siteIds: readonly string[]): void {
  const vis = visibleSiteIds(p);
  if (vis === 'all') return;
  if (siteIds.some((s) => !vis.includes(s))) throw forbidden('You can only use factories you can access');
}
