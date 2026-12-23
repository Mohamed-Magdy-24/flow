import type pg from 'pg';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { RoleRecord } from '../domain/roles.js';
import { claimScopeFor, isClaimedScope } from '../domain/role-claims.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import type { RoleClaimRepository } from '../infrastructure/repositories/role-claim-repository.js';
import { visibleSiteIds, type Principal } from '../domain/authorization.js';
import { assertSitesInScope, assertUserInScope, stopBoundCallsForRemovedSites } from './user-scope.js';
import { can } from '../domain/capabilities.js';
import { normalizeEmail, normalizeFullName } from '../domain/identity-text.js';
import type { SiteRepository, SiteRow } from '../infrastructure/repositories/site-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { PasswordHasher } from './ports.js';
import { markGuidesPending } from './guide-state.js';

export class SiteService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly sites: SiteRepository,
    private readonly audit: AuditRepository,
    private readonly hasher: PasswordHasher,
    private readonly roleClaims: RoleClaimRepository,
    // Optional so existing constructions keep working; the composition root
    // may pass the shared instance. It is stateless either way.
    private readonly notifications: NotificationRepository = new NotificationRepository(),
  ) {}

  async list(p: Principal): Promise<SiteRow[]> {
    if (!can(p, 'sites.viewDirectory')) return (await this.sites.listForUser(this.pool, p.id, false));
    const vis = visibleSiteIds(p);
    if (vis === 'all') return this.sites.listAll(this.pool);
    const mine = await this.sites.listForUser(this.pool, p.id, false);
    const extra = vis.filter((id) => !mine.some((s) => s.id === id));
    if (!extra.length) return mine;
    const all = await this.sites.listAll(this.pool);
    return all.filter((s) => vis.includes(s.id));
  }

  async listUsers(p: Principal, includeDisabled = false) {
    if (!can(p, 'admin.userRoles') && !can(p, 'users.suspend') && !can(p, 'users.resetPassword') && !can(p, 'security.sessions') && !can(p, 'security.resetTwoFactor')) throw forbidden('Not allowed to list accounts');
    const all = await this.sites.listUsersWithSites(this.pool, includeDisabled && can(p, 'users.suspend'));
    const vis = visibleSiteIds(p);
    if (vis === 'all') return all;
    const deptSite = new Map((await this.sites.listDepartments(this.pool)).map((d) => [d.id, d.siteId]));
    return all.filter((u) => u.id === p.id || u.siteIds.some((s) => vis.includes(s)) || (u.departmentId !== null && vis.includes(deptSite.get(u.departmentId) ?? '')));
  }

  async create(p: Principal, input: { code: string; nameEn: string; nameAr: string; address?: string | undefined }): Promise<SiteRow> {
    this.requireCfo(p);
    return withTransaction(this.pool, async (tx) => {
      const site = await this.sites.create(tx, input);
      // A creator whose reach is scoped (the admin.factories right granted to
      // one location's account) must be able to staff the location they just
      // made: assign them to it. Cross-location accounts already reach it and
      // are not assigned, so their own location list stays clean. Locations
      // are data — any code, any count; nothing here names one.
      const vis = visibleSiteIds(p);
      const assignedCreator = vis !== 'all';
      if (assignedCreator) {
        const mine = await this.sites.siteIdsOf(tx, p.id);
        await this.sites.replaceUserSites(tx, p.id, [...new Set([...mine, site.id])], p.id);
      }
      await this.audit.append(tx, { actorId: p.id, entity: 'site', entityId: site.id, action: 'create', before: null, after: { ...site, assignedCreator } });
      return site;
    });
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
    const vis = visibleSiteIds(p);
    return vis === 'all' ? all : all.filter((d) => vis.includes(d.siteId));
  }

  /**
   * Departments are the unit a paper is routed by: the department manager of the creator's
   * department is the person a stage resolves to. So the GM/CFO create them here and name the
   * manager, which is what makes a stage resolvable at all.
   */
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

  async updateDepartment(
    p: Principal,
    id: string,
    input: { nameEn?: string | undefined; nameAr?: string | undefined; siteId?: string | undefined; managerUserId?: string | null | undefined },
  ): Promise<void> {
    this.requireUserAdmin(p);
    if (input.siteId) assertSitesInScope(p, [input.siteId]);
    if (input.siteId && !(await this.sites.siteExists(this.pool, input.siteId))) throw invalid('Unknown location', { siteId: 'unknown' });
    await withTransaction(this.pool, async (tx) => {
      const prev = await this.sites.findDepartment(tx, id);
      if (!prev) throw notFound('Department not found');
      assertSitesInScope(p, [prev.siteId]);
      if (input.managerUserId) await this.assertManagerExists(input.managerUserId, input.siteId ?? prev.siteId, tx);
      const next = await this.sites.updateDepartment(tx, id, input);
      if (!next) throw notFound('Department not found');
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'department',
        entityId: id,
        action: 'update',
        before: { nameEn: prev.nameEn, nameAr: prev.nameAr, siteId: prev.siteId, managerUserId: prev.managerUserId },
        after: { nameEn: next.nameEn, nameAr: next.nameAr, siteId: next.siteId, managerUserId: next.managerUserId },
      });
    });
  }

  /** A department manager routes that location's papers, so they must be an
   * active account reaching that location — naming somebody from another
   * location would hand them this location's routing and sight of its work. */
  private async assertManagerExists(userId: string, siteId: string, db: pg.Pool | pg.PoolClient = this.pool): Promise<void> {
    const r = await db.query(
      `SELECT 1 FROM users u WHERE u.id = $1 AND u.status = 'active'
         AND (EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = $2)
           OR EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                       WHERE ur.user_id = u.id AND r.all_sites))`,
      [userId, siteId],
    );
    if (!r.rows.length) throw invalid('Unknown manager account', { managerUserId: 'unknown' });
  }

  async createUser(
    p: Principal,
    input: { email: string; fullName: string; password: string; roleCodes: string[]; departmentId?: string | undefined; siteIds?: string[] | undefined },
  ): Promise<{ id: string }> {
    this.requireUserAdmin(p);
    const roles = [...new Set(input.roleCodes)];
    assertNoTopRoles(await this.checkedRoles(roles), p);
    assertSitesInScope(p, input.siteIds ?? []);
    const email = normalizeEmail(input.email);
    const result = await withTransaction(this.pool, async (tx) => {
      if (await this.sites.userEmailExists(tx, email)) throw conflict('A user with this email already exists');
      let departmentId: string | null = null;
      if (input.departmentId) {
        const dept = await tx.query('SELECT site_id FROM departments WHERE id = $1', [input.departmentId]);
        if (!dept.rows.length) throw invalid('Unknown department', { departmentId: 'unknown' });
        // The department's location must be one of the locations granted to
        // the new account (the same rule setAccess applies), so a scoped
        // administrator cannot place a person into another location's
        // department and the reach that comes with it.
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
      // The new account's first roles are new to it: their guides are pending
      // from the first sign-in, and the notification waits in its inbox.
      const guides = await markGuidesPending(tx, this.notifications, user.id, { gainedRoles: fallback });
      await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: user.id, action: 'create', before: null, after: { email, roleCodes: roles, pendingGuideRoles: guides.pendingGuideRoles } });
      return user;
    });
    return result;
  }

  async assignUserRoles(p: Principal, userId: string, roleCodes: string[]): Promise<void> {
    this.requireUserAdmin(p);
    const roles = [...new Set(roleCodes)];
    assertNoTopRoles(await this.checkedRoles(roles), p);
    if (roles.length === 0) throw invalid('A user needs at least one role', { roleCodes: 'required' });
    if (userId === p.id) throw forbidden('You cannot change your own roles');
    await withTransaction(this.pool, async (tx) => {
      await assertUserInScope(tx, p, userId);
      const before = await this.sites.roleCodesOf(tx, userId);
      const beforeCatalogue = await new RoleRepository().mapByCodes(tx, before);
      if (!can(p, 'users.delete') && before.some((r) => beforeCatalogue.get(r)?.adminGrantOnly)) {
        throw forbidden('Top approver accounts cannot be changed here');
      }
      const siteIds = await this.sites.siteIdsOf(tx, userId);
      const departmentId = (await tx.query('SELECT department_id FROM users WHERE id = $1', [userId])).rows[0]?.department_id as string | null;
      await this.claimNewRoles(tx, userId, before, roles, { siteIds, departmentId });
      const freed = before.filter((r) => { const role = beforeCatalogue.get(r); return role !== undefined && isClaimedScope(role.claimScope) && !roles.includes(r); });
      if (freed.length > 0) await this.roleClaims.release(tx, userId, freed);
      await this.sites.replaceUserRoles(tx, userId, roles);
      // Gained roles make their guides pending and notify the account;
      // removed roles leave pending. Re-saving the same roles does neither.
      const guides = await markGuidesPending(tx, this.notifications, userId, {
        gainedRoles: roles.filter((r) => !before.includes(r)),
        removedRoles: before.filter((r) => !roles.includes(r)),
      });
      await this.audit.append(tx, { actorId: p.id, entity: 'user_roles', entityId: userId, action: 'replace', before: { roleCodes: before }, after: { roleCodes: roles, pendingGuideRoles: guides.pendingGuideRoles } });
    });
  }

  /** The catalogue rows for the named codes, refusing any code that is not an active role. */
  private async checkedRoles(codes: readonly string[]): Promise<Map<string, RoleRecord>> {
    const catalogue = await new RoleRepository().mapByCodes(this.pool, codes);
    if (!codes.every((r) => catalogue.get(r)?.active)) throw invalid('Unknown role code', { roleCodes: 'unknown' });
    return catalogue;
  }

  /** Claims every critical role the account gains, at the scope its catalogue row names:
      a location-scoped role claims the account's location (exactly one must be assigned), a
      department-scoped role claims the account's department, a global role claims company-wide.
      The unique indexes decide any race. */
  private async claimNewRoles(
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

  async assignUserSites(p: Principal, userId: string, siteIds: string[]): Promise<void> {
    // Assigning locations is the access right (admin.access), the same gate
    // setAccess applies to the same grant — not admin.factories, which is
    // creating locations. The route and the service now name one right.
    if (!can(p, 'admin.access')) throw forbidden('Only the finance manager or a top approver can assign locations');
    const unique = [...new Set(siteIds)];
    assertSitesInScope(p, unique);
    await withTransaction(this.pool, async (tx) => {
      await assertUserInScope(tx, p, userId);
      if (unique.length > 0 && (await this.sites.countExisting(tx, unique)) !== unique.length) {
        throw invalid('Unknown or inactive location', { siteIds: 'unknown' });
      }
      const before = await this.sites.siteIdsOf(tx, userId);
      // A scoped administrator replaces only the locations in their scope;
      // grants in locations they do not administer are preserved, not stripped.
      const vis = visibleSiteIds(p);
      const preserved = vis === 'all' ? [] : before.filter((s) => !vis.includes(s));
      const effective = [...new Set([...unique, ...preserved])];
      await this.sites.replaceUserSites(tx, userId, effective, p.id);
      const stoppedBoundCalls = await stopBoundCallsForRemovedSites(tx, userId, before.filter((s) => !effective.includes(s)));
      await this.audit.append(tx, { actorId: p.id, entity: 'user_sites', entityId: userId, action: 'replace', before: { siteIds: before }, after: { siteIds: effective, stoppedBoundCalls } });
    });
  }

  private requireCfo(p: Principal): void {
    if (!can(p, 'admin.factories')) throw forbidden('Only a top approver can manage locations');
  }

  private requireUserAdmin(p: Principal): void {
    if (!can(p, 'admin.userRoles')) throw forbidden('Only a top approver can manage user accounts');
  }
}

/** Administrator-grant-only roles are claimed at sign-up or granted by the Administrator, never by a lower admin. */
function assertNoTopRoles(catalogue: Map<string, RoleRecord>, p: Principal): void {
  if (can(p, 'users.delete')) return;
  if ([...catalogue.values()].some((r) => r.adminGrantOnly)) throw invalid('Top approval roles cannot be granted', { roleCodes: 'forbidden' });
}
