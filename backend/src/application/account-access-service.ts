import type pg from 'pg';
import { forbidden, forbiddenBecause, invalid, notFound } from '../shared/errors.js';
import { resolveScopeSiteIds, scopeAllowsSite, siteScope, type Principal } from '../domain/authorization.js';
import { assertSitesInScope, assertUserInScope, stopBoundCallsForRemovedSites } from './user-scope.js';
import { can } from '../domain/capabilities.js';
import { DEFAULT_SITE_RIGHTS, normaliseGrants, type PaperGrantInput } from '../domain/paper-permissions.js';
import { claimScopeFor, isClaimedScope } from '../domain/role-claims.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import type { PasswordHasher } from './ports.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { RoleClaimRepository, SetupCodeRepository } from '../infrastructure/repositories/role-claim-repository.js';
import type { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token-repository.js';
import type { PaperPermissionRepository } from '../infrastructure/repositories/paper-permission-repository.js';
import { AccountCore, type AccessUser } from './account-core.js';
import { markGuidesPending } from './guide-state.js';
import type { PrivilegeChangeService } from './privilege-change-service.js';
import { requirePrivilege, type PendingPrivilegeOutcome } from './privilege-outcome.js';
import { gateAccountAccess } from './account-access-privilege.js';

/** The access grants: which document types, locations, department and roles an account holds. */
export class AccountAccessService extends AccountCore {
  constructor(
    pool: pg.Pool,
    audit: AuditRepository,
    avatarMaxBytes: number,
    hasher: PasswordHasher,
    notifications: NotificationRepository,
    roleClaims: RoleClaimRepository,
    setupCodes: SetupCodeRepository,
    refreshTokens: RefreshTokenRepository,
    private readonly paperGrants: PaperPermissionRepository,
    private readonly privilege?: PrivilegeChangeService,
  ) {
    super(pool, audit, avatarMaxBytes, hasher, notifications, roleClaims, setupCodes, refreshTokens);
  }
  requireAccess(p: Principal): void {
    if (!can(p, 'admin.access')) throw forbidden('Only the finance manager or a top approver can grant access');
  }

  /** The choices the access screen offers: enabled document types and active locations. */
  async accessOptions(p: Principal): Promise<{ types: { code: string; nameEn: string; nameAr: string }[]; sites: { id: string; code: string; nameEn: string; nameAr: string }[]; departments: { id: string; siteId: string; nameEn: string; nameAr: string }[] }> {
    this.requireAccess(p);
    const t = await this.pool.query('SELECT code, name_en, name_ar FROM document_types WHERE enabled ORDER BY code');
    const resolved = await resolveScopeSiteIds(this.pool, siteScope(p));
    const s = await this.pool.query(
      'SELECT id, code, name_en, name_ar FROM sites WHERE active AND ($1::bool OR id = ANY($2::uuid[])) ORDER BY code',
      [resolved === null, resolved ?? []],
    );
    const d = await this.pool.query(
      'SELECT id, site_id, name_en, name_ar FROM departments WHERE ($1::bool OR site_id = ANY($2::uuid[])) ORDER BY site_id, name_en',
      [resolved === null, resolved ?? []],
    );
    return {
      departments: d.rows.map((x) => ({ id: x.id, siteId: x.site_id, nameEn: x.name_en, nameAr: x.name_ar })),
      types: t.rows.map((x) => ({ code: x.code, nameEn: x.name_en, nameAr: x.name_ar })),
      sites: s.rows.map((x) => ({ id: x.id, code: x.code, nameEn: x.name_en, nameAr: x.name_ar })),
    };
  }

  async listAccess(p: Principal): Promise<AccessUser[]> {
    this.requireAccess(p);
    const resolved = await resolveScopeSiteIds(this.pool, siteScope(p));
    const r = await this.pool.query(
      `SELECT u.id, u.public_id, u.full_name, u.email, u.created_at, u.avatar IS NOT NULL AS has_avatar, u.department_id,
         COALESCE((SELECT array_agg(ro.code) FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id WHERE ur.user_id = u.id), '{}') AS role_codes,
         COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = u.id), '{}') AS site_ids,
         COALESCE((SELECT array_agg(t.code) FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id WHERE g.user_id = u.id), '{}') AS type_codes
       FROM users u WHERE u.status = 'active'
         AND ($1::boolean OR u.id = $3 OR EXISTS (SELECT 1 FROM user_sites v WHERE v.user_id = u.id AND v.site_id = ANY($2::uuid[])) OR u.department_id IN (SELECT id FROM departments WHERE site_id = ANY($2::uuid[])))
       ORDER BY (SELECT count(*) FROM user_roles x WHERE x.user_id = u.id) , u.created_at DESC`,
      [resolved === null, resolved ?? [], p.id],
    );
    return r.rows.map((x) => ({
      id: x.id, publicId: x.public_id, fullName: x.full_name, email: x.email, roleCodes: x.role_codes, siteIds: x.site_ids,
      typeCodes: x.type_codes, createdAt: x.created_at.toISOString(), hasAvatar: x.has_avatar, departmentId: x.department_id,
    }));
  }

  /**
   * Finance manager, CFO and GM can set which document types an account may create and which locations it works in.
   * Changing role codes stays with the CFO and GM, because roles carry approval authority.
   */
  async setAccess(p: Principal, userId: string, input: { typeCodes: string[]; siteIds: string[]; roleCodes?: string[] | undefined; departmentId?: string | null | undefined; paperPermissions?: PaperGrantInput[] | undefined }): Promise<PendingPrivilegeOutcome | null> {
    return gateAccountAccess(this, requirePrivilege(this.privilege), p, userId, input);
  }


  /** The grant itself, inside the caller's transaction, so an access-request decision and its grant commit together. */
  async applyAccess(tx: pg.PoolClient, p: Principal, userId: string, input: { typeCodes: string[]; siteIds: string[]; roleCodes?: string[] | undefined; departmentId?: string | null | undefined; paperPermissions?: PaperGrantInput[] | undefined }): Promise<void> {
    this.requireAccess(p);
    if (input.roleCodes && !can(p, 'admin.userRoles')) throw forbidden('Only a top approver can change approval roles');
    const catalogue = input.roleCodes ? await new RoleRepository().mapByCodes(tx, input.roleCodes) : new Map();
    if (input.roleCodes && !input.roleCodes.every((r) => catalogue.get(r)?.active)) throw invalid('Unknown role code', { roleCodes: 'unknown' });
    if (input.roleCodes?.some((r) => catalogue.get(r)?.adminGrantOnly)) throw invalid('Top approval roles cannot be granted', { roleCodes: 'forbidden' });
    {
      const u = await tx.query(`SELECT department_id FROM users WHERE id = $1 AND status = 'active'`, [userId]);
      if (!u.rows.length) throw notFound('User not found');
      const currentDepartmentId = u.rows[0].department_id as string | null;
      await assertUserInScope(tx, p, userId);
      assertSitesInScope(p, input.siteIds);
      if (input.roleCodes) {
        // Replacing roles drops every role not listed, so CFO and GM holders cannot be touched here (this also keeps the last one in place).
        const top = await tx.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.top_approver AND r.active`, [userId]);
        if (top.rows.length) throw forbidden('Top approval roles cannot be changed here; the last active holder must stay in place');
      }
      if (!can(p, 'admin.userRoles')) {
        // The finance manager sets up ordinary accounts only; people who already approve are managed by the CFO or GM.
        const held = await tx.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND NOT r.is_default`, [userId]);
        if (held.rows.length) throw forbiddenBecause('needs_top_approver', 'Only a top approver can change accounts that hold approval roles');
      }
      const types = await tx.query('SELECT id, code FROM document_types WHERE code = ANY($1) AND enabled', [input.typeCodes]);
      if (types.rows.length !== new Set(input.typeCodes).size) throw invalid('Unknown document type', { typeCodes: 'unknown' });
      const siteIds = [...new Set(input.siteIds)];
      const ok = await tx.query('SELECT count(*)::int AS n FROM sites WHERE id = ANY($1) AND active', [siteIds]);
      if (ok.rows[0].n !== siteIds.length) throw invalid('Unknown or inactive location', { siteIds: 'unknown' });
      const before = await tx.query(
        `SELECT COALESCE((SELECT array_agg(t.code) FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id WHERE g.user_id = $1), '{}') AS types,
                COALESCE((SELECT array_agg(site_id) FROM user_sites WHERE user_id = $1), '{}') AS sites`,
        [userId],
      );
      await tx.query('DELETE FROM user_type_grants WHERE user_id = $1', [userId]);
      if (types.rows.length) await tx.query('INSERT INTO user_type_grants (user_id, doc_type_id, granted_by) SELECT $1, id, $3 FROM document_types WHERE id = ANY($2)', [userId, types.rows.map((t: { id: string }) => t.id), p.id]);
      const prevSites = new Set<string>(before.rows[0].sites);
      // A scoped administrator replaces only locations in their scope;
      // grants elsewhere are preserved (and their bound links keep working).
      const vis = siteScope(p);
      const preserved = [...prevSites].filter((x) => !scopeAllowsSite(vis,x));
      const effectiveSiteIds = [...new Set([...siteIds, ...preserved])];
      await tx.query('DELETE FROM user_sites WHERE user_id = $1', [userId]);
      if (effectiveSiteIds.length) await tx.query('INSERT INTO user_sites (user_id, site_id, is_default, assigned_by) SELECT $1, site_id, site_id = $3, $4 FROM unnest($2::uuid[]) AS site_id', [userId, effectiveSiteIds, effectiveSiteIds[0], p.id]);
      // Paper rights follow the locations: a location taken away takes its rights with it, a location
      // just granted starts with the rights the access screen shows as defaults, and a caller that
      // names the rights gets exactly those.
      if (input.paperPermissions !== undefined) {
        const grants = normaliseGrants(input.paperPermissions);
        const ends = grants.flatMap((g) => [g.siteId, ...(g.counterpartSiteId ? [g.counterpartSiteId] : [])]);
        assertSitesInScope(p, ends);
        const known = await tx.query('SELECT count(*)::int AS n FROM sites WHERE id = ANY($1) AND active', [[...new Set(ends)]]);
        if (known.rows[0].n !== new Set(ends).size) throw invalid('Unknown or inactive location', { paperPermissions: 'unknown' });
        await this.paperGrants.replace(tx, userId, grants, p.id);
      } else {
        await this.paperGrants.keepOnlySites(tx, userId, effectiveSiteIds);
        await this.paperGrants.insert(tx, userId, effectiveSiteIds.flatMap((siteId) => DEFAULT_SITE_RIGHTS.map((permission) => ({ permission, siteId, counterpartSiteId: null }))), p.id);
      }
      if (input.departmentId !== undefined) {
        if (input.departmentId) {
          const d = await tx.query('SELECT 1 FROM departments WHERE id = $1 AND site_id = ANY($2)', [input.departmentId, effectiveSiteIds]);
          if (!d.rows.length) throw invalid('The department must belong to one of the granted locations', { departmentId: 'unknown' });
        }
        await tx.query('UPDATE users SET department_id = $2, updated_at = now() WHERE id = $1', [userId, input.departmentId]);
      }
      let beforeRoles: string[] | null = null;
      if (input.roleCodes) {
        // Replacing roles drops every role not listed, so claimed roles are released and re-claimed
        // in the same transaction; the unique indexes decide any race for a just-freed claim.
        beforeRoles = ((await tx.query('SELECT r.code AS code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1', [userId])).rows as { code: string }[]).map((x) => x.code);
        const beforeCatalogue = await new RoleRepository().mapByCodes(tx, beforeRoles);
        const freed = beforeRoles.filter((r) => { const role = beforeCatalogue.get(r); return role !== undefined && isClaimedScope(role.claimScope) && !input.roleCodes!.includes(r); });
        if (freed.length > 0) await this.roleClaims.release(tx, userId, freed);
        const effectiveDepartment = input.departmentId !== undefined ? input.departmentId : currentDepartmentId;
        for (const code of new Set(input.roleCodes)) {
          const role = catalogue.get(code)!;
          if (isClaimedScope(role.claimScope) && !beforeRoles.includes(code)) {
            const scope = claimScopeFor(role.claimScope, {
              siteId: effectiveSiteIds.length === 1 ? effectiveSiteIds[0] : undefined,
              departmentId: effectiveDepartment ?? undefined,
            });
            await this.roleClaims.claim(tx, { roleCode: code, userId, scope: scope ?? {} });
          }
        }
        await tx.query('DELETE FROM user_roles WHERE user_id = $1', [userId]);
        if (input.roleCodes.length) await tx.query('INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = ANY($2)', [userId, [...new Set(input.roleCodes)]]);
      }
      const gained = input.typeCodes.filter((c) => !(before.rows[0].types as string[]).includes(c));
      // One notification for the whole grant: a gained role makes its guide
      // pending, a removed role leaves pending, and gained types/locations
      // notify as they always did. All inside this transaction.
      const guides = await markGuidesPending(tx, this.notifications, userId, {
        gainedRoles: beforeRoles && input.roleCodes ? [...new Set(input.roleCodes)].filter((r) => !beforeRoles!.includes(r)) : [],
        removedRoles: beforeRoles && input.roleCodes ? beforeRoles.filter((r) => !input.roleCodes!.includes(r)) : [],
        alsoNotify: gained.length > 0 || siteIds.some((x) => !prevSites.has(x)),
        payload: { typeCodes: input.typeCodes },
      });
      const stoppedBoundCalls = await stopBoundCallsForRemovedSites(tx, userId, [...prevSites].filter((s) => !effectiveSiteIds.includes(s)));
      await this.audit.append(tx, {
        actorId: p.id, entity: 'user_access', entityId: userId, action: 'replace',
        before: { typeCodes: before.rows[0].types, siteIds: [...prevSites] },
        after: { typeCodes: input.typeCodes, siteIds: effectiveSiteIds, stoppedBoundCalls, pendingGuideRoles: guides.pendingGuideRoles, ...(input.roleCodes ? { roleCodes: input.roleCodes } : {}) },
      });
    }
  }
}
