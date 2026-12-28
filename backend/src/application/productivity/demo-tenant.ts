import type pg from 'pg';
import type { Principal } from '../../domain/authorization.js';
import { invalid } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';

/**
 * The demo tenant (#51): one marked demo location (code DEMO,
 * sites.is_demo) a top approver toggles on and off. While it is on, demo
 * drafts are created there, isolated from every real location, and only
 * the people who turned it on are assigned to it. No demo accounts exist,
 * so there is no extra sign-in surface. Turning it off removes the
 * caller's demo drafts in it, unassigns everyone and deactivates it —
 * refused while anything real (another person's papers, departments,
 * budgets, …) still references it, so the toggle can never destroy real
 * work. The row itself stays, inactive: audit entries reference it and
 * the audit log is append-only. A real location that already carries the
 * code DEMO is never adopted; the toggle refuses instead. Callers check
 * the admin capability before delegating here.
 */
export interface DemoTenantState { code: string; active: boolean }
export interface DemoSite { id: string; active: boolean; isDemo: boolean }

export const DEMO_SITE_CODE = 'DEMO';
/** References that never block turning the tenant off: assignments and
 * numbering counters are cleared by the toggle, audit rows are history,
 * and documents are judged separately (own demo drafts may go). */
const NON_BLOCKING_REFS = new Set(['user_sites', 'numbering_counters', 'audit_log', 'documents', 'paper_permissions', 'access_rules']);

export class DemoTenant {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly deleteDraft: (p: Principal, id: string, version: number) => Promise<void>,
  ) {}

  async site(db: pg.Pool | pg.PoolClient): Promise<DemoSite | null> {
    const r = await db.query<{ id: string; active: boolean; is_demo: boolean }>(
      'SELECT id, active, is_demo FROM sites WHERE code = $1', [DEMO_SITE_CODE],
    );
    const row = r.rows[0];
    return row ? { id: row.id, active: row.active, isDemo: row.is_demo } : null;
  }

  state(site: DemoSite | null): DemoTenantState | null {
    return site?.isDemo ? { code: DEMO_SITE_CODE, active: site.active } : null;
  }

  /** Turns the demo location on (creating or reactivating it) and assigns
   * the caller to it. Idempotent; a second top approver turning it on
   * simply joins it. The assignment takes effect from the next request,
   * which is when demo drafts start landing there. */
  async on(p: Principal): Promise<{ demoTenant: DemoTenantState }> {
    await withTransaction(this.pool, async (tx) => {
      const existing = await this.site(tx);
      if (existing && !existing.isDemo) {
        throw invalid('A real location already uses the code DEMO, so the demo location cannot be created', { demoTenant: 'code_taken' });
      }
      let id = existing?.id;
      if (!id) {
        const made = await tx.query<{ id: string }>(
          `INSERT INTO sites (code, name_en, name_ar, is_demo) VALUES ($1, 'Demo location', 'موقع تجريبي', true) RETURNING id`,
          [DEMO_SITE_CODE],
        );
        id = made.rows[0]!.id;
      } else if (!existing!.active) {
        await tx.query('UPDATE sites SET active = true, updated_at = now() WHERE id = $1', [id]);
      }
      await tx.query(
        'INSERT INTO user_sites (user_id, site_id, is_default, assigned_by) VALUES ($1, $2, false, $1) ON CONFLICT DO NOTHING',
        [p.id, id],
      );
      // The same default paper rights granting any location carries
      // (create + print); without them no demo draft could be created here.
      await tx.query(
        `INSERT INTO paper_permissions (user_id, permission, direction, site_id, granted_by)
         VALUES ($1, 'papers.create', 'site', $2, $1), ($1, 'papers.print', 'site', $2, $1)
         ON CONFLICT DO NOTHING`,
        [p.id, id],
      );
      await this.audit.append(tx, {
        actorId: p.id, entity: 'demo_tenant', entityId: id, action: 'enable',
        before: { active: existing?.active ?? false }, after: { code: DEMO_SITE_CODE, active: true },
      });
    });
    return { demoTenant: { code: DEMO_SITE_CODE, active: true } };
  }

  /** Records still referencing the demo location that are not the
   * caller's own demo drafts: real work the toggle must not destroy.
   * Read from the foreign-key catalogue so a future table referencing
   * sites is covered without editing this list. */
  private async blockers(db: pg.Pool | pg.PoolClient, p: Principal, siteId: string): Promise<number> {
    const docs = await db.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM documents
        WHERE site_id = $1 AND NOT (creator_id = $2 AND status = 'DRAFT' AND is_demo)`,
      [siteId, p.id],
    );
    let total = docs.rows[0]?.count ?? 0;
    // Generated access rules derive from the assignments and paper rights
    // the toggle clears (their triggers regenerate them away); a manual
    // rule naming the demo location is real configuration and blocks.
    const manualRules = await db.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM access_rules
        WHERE origin = 'manual'
          AND $1 IN (subject_site_id, resource_site_id, resource_counterpart_site_id)`,
      [siteId],
    );
    total += manualRules.rows[0]?.count ?? 0;
    const refs = await db.query<{ table_name: string; column_name: string }>(
      `SELECT c.relname AS table_name, a.attname AS column_name
         FROM pg_constraint con
         JOIN pg_class c ON c.oid = con.conrelid
         JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = ANY (con.conkey)
        WHERE con.contype = 'f' AND con.confrelid = 'sites'::regclass`,
    );
    for (const ref of refs.rows) {
      if (NON_BLOCKING_REFS.has(ref.table_name)) continue;
      if (!/^[a-z_][a-z0-9_]*$/.test(ref.table_name) || !/^[a-z_][a-z0-9_]*$/.test(ref.column_name)) continue;
      const r = await db.query<{ count: number }>(
        `SELECT count(*)::int AS count FROM "${ref.table_name}" WHERE "${ref.column_name}" = $1`, [siteId],
      );
      total += r.rows[0]?.count ?? 0;
    }
    return total;
  }

  /** Turns the demo location off: the caller's demo drafts in it are
   * removed, everyone is unassigned and it is deactivated. Refused,
   * changing nothing, while real records still reference it. */
  async off(p: Principal): Promise<{ demoTenant: DemoTenantState | null; removed: number }> {
    const site = await this.site(this.pool);
    if (!site?.isDemo || !site.active) return { demoTenant: this.state(site), removed: 0 };
    const inUse = await this.blockers(this.pool, p, site.id);
    if (inUse > 0) {
      throw invalid(`The demo location is in use by ${inUse} record(s) that are not your demo drafts; remove them first`, { demoTenant: 'in_use' });
    }
    const drafts = await this.pool.query<{ id: string; version: number }>(
      `SELECT id, version FROM documents
        WHERE site_id = $1 AND creator_id = $2 AND status = 'DRAFT' AND is_demo`,
      [site.id, p.id],
    );
    let removed = 0;
    for (const draft of drafts.rows) {
      await this.deleteDraft(p, draft.id, draft.version);
      removed += 1;
    }
    await withTransaction(this.pool, async (tx) => {
      // Re-judged inside the transaction: work that arrived while the
      // drafts were being removed keeps the location on.
      if ((await this.blockers(tx, p, site.id)) > 0) {
        throw invalid('The demo location came into use while it was being turned off; it stays on', { demoTenant: 'in_use' });
      }
      await tx.query('DELETE FROM numbering_counters WHERE site_id = $1', [site.id]);
      await tx.query('DELETE FROM paper_permissions WHERE site_id = $1 OR counterpart_site_id = $1', [site.id]);
      await tx.query('DELETE FROM user_sites WHERE site_id = $1', [site.id]);
      await tx.query('UPDATE sites SET active = false, updated_at = now() WHERE id = $1', [site.id]);
      await this.audit.append(tx, {
        actorId: p.id, entity: 'demo_tenant', entityId: site.id, action: 'disable',
        before: { code: DEMO_SITE_CODE, active: true }, after: { code: DEMO_SITE_CODE, active: false, removedDrafts: removed },
      });
    });
    return { demoTenant: { code: DEMO_SITE_CODE, active: false }, removed };
  }

}
