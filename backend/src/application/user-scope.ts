import type pg from 'pg';
import { forbidden, notFound } from '../shared/errors.js';
import { resolveScopeSiteIds, scopeAllowsSite, siteScope, type Principal } from '../domain/authorization.js';

/** A reader who sees every factory is unrestricted; anyone else (an admin capability granted to a one-factory account) is held to their factories. */
export async function assertUserInScope(db: pg.Pool | pg.PoolClient, p: Principal, userId: string): Promise<void> {
  if (userId === p.id) return;
  const resolved = await resolveScopeSiteIds(db, siteScope(p));
  if (resolved === null) return;
  const r = await db.query(
    `SELECT 1 FROM users u LEFT JOIN departments d ON d.id = u.department_id
     WHERE u.id = $1 AND (d.site_id = ANY($2::uuid[]) OR EXISTS (SELECT 1 FROM user_sites s WHERE s.user_id = u.id AND s.site_id = ANY($2::uuid[])))`,
    [userId, resolved],
  );
  if (r.rows.length === 0) throw notFound('User not found');
}

/**
 * A factory taken away stops that person's personal links to it carrying
 * anything: queued calls on their factory-bound connections for the removed
 * factories die here, with the reason on them, instead of travelling on
 * credentials whose owner no longer reaches the factory. The link itself is
 * left dormant (use is refused by reach) so re-granting the factory restores
 * it without re-entering secrets. Returns how many calls stopped.
 */
export async function stopBoundCallsForRemovedSites(
  tx: pg.PoolClient,
  userId: string,
  removedSiteIds: readonly string[],
): Promise<number> {
  if (removedSiteIds.length === 0) return 0;
  const r = await tx.query(
    `UPDATE integration_calls c SET state = 'dead', next_attempt_at = NULL, updated_at = now(),
            error = 'Stopped: the connection owner no longer reaches the factory this link belongs to'
     FROM integrations i
     WHERE c.integration_id = i.id AND i.owner_user_id = $1 AND i.site_id = ANY($2::uuid[])
       AND c.direction = 'outbound' AND c.state IN ('pending', 'failed')`,
    [userId, [...removedSiteIds]],
  );
  return r.rowCount ?? 0;
}

export function assertSitesInScope(p: Principal, siteIds: readonly string[]): void {
  const vis = siteScope(p);
  if (siteIds.some((s) => !scopeAllowsSite(vis,s))) throw forbidden('You can only use factories you can access');
}
