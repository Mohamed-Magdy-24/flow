import type pg from 'pg';
import { forbidden, notFound } from '../shared/errors.js';
import { visibleSiteIds, type Principal } from '../domain/authorization.js';
import { assertSitesInScope, assertUserInScope } from './user-scope.js';
import { can } from '../domain/capabilities.js';
import { TOP_APPROVER_SQL } from '../domain/roles.js';
import { normaliseGrants, type PaperGrantInput, type PaperPermissionKind } from '../domain/paper-permissions.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import { PaperPermissionRepository, type PaperGrantRow } from '../infrastructure/repositories/paper-permission-repository.js';

export interface PaperPermissionPerson {
  id: string;
  publicId: string;
  fullName: string;
  roleCodes: string[];
  siteIds: string[];
  grants: PaperGrantRow[];
}

export interface PaperPermissionOverview {
  kinds: PaperPermissionKind[];
  sites: { id: string; code: string; nameEn: string; nameAr: string }[];
  users: PaperPermissionPerson[];
}

/**
 * Who may do what with a paper, factory by factory. Read and edited by whoever grants access
 * (admin.access); an account that approves can only have its rights changed by the CFO or GM,
 * so nobody strips a top approver's rights by way of the access screen.
 */
export class PaperPermissionService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly repo: PaperPermissionRepository = new PaperPermissionRepository(),
  ) {}

  private requireAccess(p: Principal): void {
    if (!can(p, 'admin.access')) throw forbidden('Only the finance manager or a top approver can set paper rights');
  }

  /** Everything the access screen needs in one read: the kinds, the factories, and the people with their rights. */
  async overview(p: Principal): Promise<PaperPermissionOverview> {
    this.requireAccess(p);
    const vis = visibleSiteIds(p);
    const [kinds, sites, people] = await Promise.all([
      this.repo.kinds(this.pool),
      this.pool.query('SELECT id, code, name_en, name_ar FROM sites WHERE active ORDER BY code'),
      this.pool.query(
        `SELECT u.id, u.public_id, u.full_name,
                COALESCE((SELECT array_agg(ro.code) FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id WHERE ur.user_id = u.id), '{}') AS role_codes,
                COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = u.id), '{}') AS site_ids
         FROM users u
         WHERE u.status = 'active'
           AND ($1::boolean OR u.id = $3
                OR EXISTS (SELECT 1 FROM user_sites v WHERE v.user_id = u.id AND v.site_id = ANY($2::uuid[]))
                OR u.department_id IN (SELECT id FROM departments WHERE site_id = ANY($2::uuid[])))
         ORDER BY u.full_name`,
        [vis === 'all', vis === 'all' ? [] : [...vis], p.id],
      ),
    ]);
    const grants = await this.repo.listForUsers(this.pool, people.rows.map((x) => x.id as string));
    return {
      kinds,
      sites: sites.rows.map((x) => ({ id: x.id as string, code: x.code as string, nameEn: x.name_en as string, nameAr: x.name_ar as string })),
      users: people.rows.map((x) => ({
        id: x.id as string,
        publicId: x.public_id as string,
        fullName: x.full_name as string,
        roleCodes: x.role_codes as string[],
        siteIds: x.site_ids as string[],
        grants: grants.get(x.id as string) ?? [],
      })),
    };
  }

  /** One account's rights, for the edit dialog. */
  async forUser(p: Principal, userId: string): Promise<PaperGrantRow[]> {
    this.requireAccess(p);
    await assertUserInScope(this.pool, p, userId);
    return this.repo.listFor(this.pool, userId);
  }

  /** Replaces one account's rights. Audited, so a removed right can always be traced to who removed it. */
  async replace(p: Principal, userId: string, input: readonly PaperGrantInput[]): Promise<PaperGrantRow[]> {
    this.requireAccess(p);
    const grants = normaliseGrants(input);
    await withTransaction(this.pool, async (tx) => {
      const u = await tx.query(`SELECT 1 FROM users WHERE id = $1 AND status = 'active'`, [userId]);
      if (!u.rows.length) throw notFound('User not found');
      await assertUserInScope(tx, p, userId);
      const sites = [...new Set(grants.flatMap((g) => [g.siteId, ...(g.counterpartSiteId ? [g.counterpartSiteId] : [])]))];
      assertSitesInScope(p, sites);
      if (sites.length > 0) {
        const ok = await tx.query('SELECT count(*)::int AS n FROM sites WHERE id = ANY($1) AND active', [sites]);
        if (ok.rows[0].n !== sites.length) throw notFound('Unknown factory');
      }
      const top = await tx.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.code IN (${TOP_APPROVER_SQL})`, [userId]);
      if (top.rows.length > 0 && !can(p, 'admin.userRoles')) throw forbidden('Only the CFO, the GM or the Administrator can change the paper rights of an account that approves');
      const before = await this.repo.listFor(tx, userId);
      await this.repo.replace(tx, userId, grants, p.id);
      await this.audit.append(tx, {
        actorId: p.id, entity: 'user_paper_permissions', entityId: userId, action: 'replace',
        before: { grants: before.map((g) => ({ permission: g.permission, siteId: g.siteId, counterpartSiteId: g.counterpartSiteId })) },
        after: { grants },
      });
    });
    return this.repo.listFor(this.pool, userId);
  }

  /** The caller's own rights, so the app can show the buttons the API would accept. */
  async mine(p: Principal): Promise<PaperGrantRow[]> {
    return this.repo.listFor(this.pool, p.id);
  }
}
