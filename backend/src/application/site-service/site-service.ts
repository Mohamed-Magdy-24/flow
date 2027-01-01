import { __SiteService_assignUserRoles as __delegate_SiteService_assignUserRoles, __SiteService_applyAssignUserRoles as __delegate_SiteService_applyAssignUserRoles, __SiteService_updateDepartment as __delegate_SiteService_updateDepartment, __SiteService_assignUserSites as __delegate_SiteService_assignUserSites, __SiteService_applyAssignUserSites as __delegate_SiteService_applyAssignUserSites, __SiteService_create as __delegate_SiteService_create } from './user-roles-and-sites.js';
import type pg from 'pg';
import { conflict, forbidden, invalid, notFound } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { RoleRecord } from '../../domain/roles.js';
import { claimScopeFor, isClaimedScope } from '../../domain/role-claims.js';
import { RoleRepository } from '../../infrastructure/repositories/role-repository.js';
import type { RoleClaimRepository } from '../../infrastructure/repositories/role-claim-repository.js';
import { scopeIds, scopeAllowsSite, siteScope, type Principal } from '../../domain/authorization.js';
import { assertSitesInScope } from '../user-scope.js';
import { can } from '../../domain/capabilities.js';
import { normalizeEmail, normalizeFullName } from '../../domain/identity-text.js';
import { filterUsersAtLocation } from './users-at-location.js';
import type { SiteRepository, SiteRow } from '../../infrastructure/repositories/site-repository.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../../infrastructure/repositories/notification-repository.js';
import type { PasswordHasher } from '../ports.js';
import { markGuidesPending } from '../guide-state.js';
import { assertNoTopRoles } from './user-roles-and-sites.js';
import type { PrivilegeChangeService } from '../privilege-change-service.js';
import { requirePrivilege, type PendingPrivilegeOutcome } from '../privilege-outcome.js';
import { applyCreateGrant, createBareUser, gateCreateUser } from '../site-privilege.js';

export interface CreateUserInput { email: string; fullName: string; password: string; roleCodes: string[]; departmentId?: string | undefined; siteIds?: string[] | undefined }

export class SiteService {
constructor(
     readonly pool: pg.Pool,
     readonly sites: SiteRepository,
     readonly audit: AuditRepository,
     readonly hasher: PasswordHasher,
     readonly roleClaims: RoleClaimRepository,
     readonly notifications: NotificationRepository,
     readonly privilege?: PrivilegeChangeService,
  ) {}
async list(p: Principal): Promise<SiteRow[]> {
    const vis = siteScope(p);
    if (!can(p, 'sites.viewDirectory')) {
      return (await this.sites.listForUser(this.pool, p.id, false)).filter((s) => scopeAllowsSite(vis, s.id));
    }
    if (vis.kind === 'sites') {
      const mine = (await this.sites.listForUser(this.pool, p.id, false)).filter((s) => scopeAllowsSite(vis, s.id));
      const extra = scopeIds(vis).filter((id) => !mine.some((s) => s.id === id));
      if (!extra.length) return mine;
    }
    const all = await this.sites.listAll(this.pool);
    return all.filter((s) => scopeAllowsSite(vis,s.id));
  }
async listUsers(p: Principal, includeDisabled = false, siteId?: string) {
    if (!can(p, 'admin.userRoles') && !can(p, 'users.suspend') && !can(p, 'users.resetPassword') && !can(p, 'security.sessions') && !can(p, 'security.resetTwoFactor')) throw forbidden('Not allowed to list accounts');
    const all = await this.sites.listUsersWithSites(this.pool, includeDisabled && can(p, 'users.suspend'));
    const vis = siteScope(p);
    const deptSite = new Map((await this.sites.listDepartments(this.pool)).map((d) => [d.id, d.siteId]));
    const scoped = vis.kind === 'all' ? all : all.filter((u) => {
      if (u.id === p.id || u.siteIds.some((s) => scopeAllowsSite(vis,s))) return true;
      if (u.siteIds.length === 0 && u.departmentId === null) return vis.kind !== 'sites';
      const ds = u.departmentId !== null ? deptSite.get(u.departmentId) : undefined;
      return ds !== undefined && scopeAllowsSite(vis, ds);
    });
    if (siteId === undefined) return scoped;
    // The directory follows the location a person is working in; only the user administrator may ask
    // for every location at once, because that is the whole company in one list.
    if (siteId === 'all') {
      if (!can(p, 'admin.userRoles')) throw forbidden('Listing every location needs the user administration right');
      return scoped;
    }
    assertSitesInScope(p, [siteId]);
    return filterUsersAtLocation(scoped, siteId, deptSite);
  }
async update(
    p: Principal,
    id: string,
    input: { nameEn?: string | undefined; nameAr?: string | undefined; address?: string | undefined; active?: boolean | undefined },
  ): Promise<SiteRow> {
    this.requireCfo(p);
    // The right may be granted scoped to one location; editing or
    // deactivating another location is outside it.
    assertSitesInScope(p, [id]);
    return withTransaction(this.pool, async (tx) => {
      const prev = await this.sites.findSite(tx, id);
      if (!prev) throw notFound('Location not found');
      const site = await this.sites.update(tx, id, input);
      if (!site) throw notFound('Location not found');
      await this.audit.append(tx, { actorId: p.id, entity: 'site', entityId: id, action: 'update', before: { nameEn: prev.nameEn, nameAr: prev.nameAr, address: prev.address, active: prev.active }, after: input });
      return site;
    });
  }
async listDepartments(p: Principal) {
    this.requireUserAdmin(p);
    const all = await this.sites.listDepartments(this.pool);
    const vis = siteScope(p);
    return all.filter((d) => scopeAllowsSite(vis,d.siteId));
  }
async createDepartment(
    p: Principal,
    input: { siteId: string; nameEn: string; nameAr: string; managerUserId?: string | null | undefined },
  ): Promise<{ id: string }> {
    this.requireUserAdmin(p);
    assertSitesInScope(p, [input.siteId]);
    if (!(await this.sites.siteExists(this.pool, input.siteId))) throw invalid('Unknown location', { siteId: 'unknown' });
    if (input.managerUserId) await this.assertManagerExists(input.managerUserId, input.siteId);
    return withTransaction(this.pool, async (tx) => {
      const dept = await this.sites.createDepartment(tx, {
        siteId: input.siteId,
        nameEn: input.nameEn.trim(),
        nameAr: input.nameAr.trim(),
        managerUserId: input.managerUserId ?? null,
      });
      await this.audit.append(tx, { actorId: p.id, entity: 'department', entityId: dept.id, action: 'create', before: null, after: { nameEn: dept.nameEn, siteId: dept.siteId, managerUserId: dept.managerUserId } });
      return { id: dept.id };
    });
  }
 async assertManagerExists(userId: string, siteId: string, db: pg.Pool | pg.PoolClient = this.pool): Promise<void> {
    const r = await db.query(
      `SELECT 1 FROM users u WHERE u.id = $1 AND u.status = 'active'
         AND (EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = $2)
           OR EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                       WHERE ur.user_id = u.id AND r.all_sites))`,
      [userId, siteId],
    );
    if (!r.rows.length) throw invalid('Unknown manager account', { managerUserId: 'unknown' });
  }
 async checkedRoles(codes: readonly string[]): Promise<Map<string, RoleRecord>> {
    const catalogue = await new RoleRepository().mapByCodes(this.pool, codes);
    if (!codes.every((r) => catalogue.get(r)?.active)) throw invalid('Unknown role code', { roleCodes: 'unknown' });
    return catalogue;
  }
 async claimNewRoles(
    tx: Parameters<Parameters<typeof withTransaction>[1]>[0],
    userId: string,
    before: readonly string[],
    after: readonly string[],
    ctx: { siteIds: readonly string[]; departmentId: string | null },
  ): Promise<void> {
    const catalogue = await new RoleRepository().mapByCodes(tx, after);
    for (const code of after) {
      const role = catalogue.get(code);
      if (!role || !isClaimedScope(role.claimScope) || before.includes(code)) continue;
      const scope = claimScopeFor(role.claimScope, {
        siteId: ctx.siteIds.length === 1 ? ctx.siteIds[0] : undefined,
        departmentId: ctx.departmentId ?? undefined,
      });
      await this.roleClaims.claim(tx, { roleCode: code, userId, scope: scope ?? {} });
    }
  }
 requireCfo(p: Principal): void {
    if (!can(p, 'admin.factories')) throw forbidden('Only a top approver can manage locations');
  }
 requireUserAdmin(p: Principal): void {
    if (!can(p, 'admin.userRoles')) throw forbidden('Only a top approver can manage user accounts');
  }

  createUser(p: Principal, input: CreateUserInput): Promise<{ id: string } & PendingPrivilegeOutcome> {
    return gateCreateUser(this, requirePrivilege(this.privilege), p, input);
  }
  applyCreateUser(tx: pg.PoolClient, p: Principal, input: CreateUserInput): Promise<{ id: string }> { return __SiteService_applyCreateUser.call(this, tx, p, input); }
  createBareUser(tx: pg.PoolClient, p: Principal, input: CreateUserInput): Promise<{ id: string }> { return createBareUser(this, tx, p, input); }
  applyCreateGrant(tx: pg.PoolClient, p: Principal, userId: string, grant: { roleCodes: string[]; siteIds: string[]; departmentId: string | null }): Promise<void> { return applyCreateGrant(this, tx, p, userId, grant); }
  assignUserRoles(p: Principal, userId: string, roleCodes: string[]): Promise<PendingPrivilegeOutcome | null> { return __delegate_SiteService_assignUserRoles.call(this, p, userId, roleCodes); }
  applyAssignUserRoles(tx: pg.PoolClient, p: Principal, userId: string, roleCodes: string[]): Promise<void> { return __delegate_SiteService_applyAssignUserRoles.call(this, tx, p, userId, roleCodes); }
  updateDepartment(p: Principal, id: string, input: { nameEn?: string | undefined; nameAr?: string | undefined; siteId?: string | undefined; managerUserId?: string | null | undefined }): Promise<void> { return __delegate_SiteService_updateDepartment.call(this, p, id, input); }
  assignUserSites(p: Principal, userId: string, siteIds: string[]): Promise<PendingPrivilegeOutcome | null> { return __delegate_SiteService_assignUserSites.call(this, p, userId, siteIds); }
  applyAssignUserSites(tx: pg.PoolClient, p: Principal, userId: string, siteIds: string[]): Promise<void> { return __delegate_SiteService_applyAssignUserSites.call(this, tx, p, userId, siteIds); }
  create(p: Principal, input: { code: string; nameEn: string; nameAr: string; address?: string | undefined }): Promise<SiteRow> { return __delegate_SiteService_create.call(this, p, input); }
}


export const __SiteService_applyCreateUser: SiteService['applyCreateUser'] = async function(this: SiteService, tx: pg.PoolClient, p: Principal, input: CreateUserInput) {
    this.requireUserAdmin(p);
    const roles = [...new Set(input.roleCodes)];
    assertNoTopRoles(await this.checkedRoles(roles), p);
    assertSitesInScope(p, input.siteIds ?? []);
    const email = normalizeEmail(input.email);
    if (await this.sites.userEmailExists(tx, email)) throw conflict('A user with this email already exists');
    let departmentId: string | null = null;
    if (input.departmentId) {
      const dept = await tx.query('SELECT site_id FROM departments WHERE id = $1', [input.departmentId]);
      if (!dept.rows.length) throw invalid('Unknown department', { departmentId: 'unknown' });
      if (!(input.siteIds ?? []).includes(dept.rows[0].site_id as string)) {
        throw invalid('The department must belong to one of the granted locations', { departmentId: 'unknown' });
      }
      departmentId = input.departmentId;
    }
    const siteIds = [...new Set(input.siteIds ?? [])];
    if (siteIds.length > 0 && (await this.sites.countExisting(tx, siteIds)) !== siteIds.length) throw invalid('Unknown or inactive location', { siteIds: 'unknown' });
    const user = await this.sites.createUser(tx, { email, fullName: normalizeFullName(input.fullName), passwordHash: await this.hasher.hash(input.password), departmentId });
    await this.claimNewRoles(tx, user.id, [], roles, { siteIds, departmentId });
    const fallback = roles.length > 0 ? roles : [await new RoleRepository().defaultRoleCode(tx)].filter((c): c is string => c !== null);
    await this.sites.replaceUserRoles(tx, user.id, fallback);
    if (siteIds.length > 0) await this.sites.replaceUserSites(tx, user.id, siteIds, p.id);
    const guides = await markGuidesPending(tx, this.notifications, user.id, { gainedRoles: fallback });
    await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: user.id, action: 'create', before: null, after: { email, roleCodes: roles, pendingGuideRoles: guides.pendingGuideRoles } });
    return user;
  };

