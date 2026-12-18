import type pg from 'pg';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { RoleRecord } from '../domain/roles.js';
import { claimScopeFor, isClaimedScope } from '../domain/role-claims.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import type { RoleClaimRepository } from '../infrastructure/repositories/role-claim-repository.js';
import { visibleSiteIds, type Principal } from '../domain/authorization.js';
import { assertSitesInScope, assertUserInScope } from './user-scope.js';
import { can } from '../domain/capabilities.js';
import { normalizeEmail, normalizeFullName } from '../domain/identity-text.js';
import type { SiteRepository, SiteRow } from '../infrastructure/repositories/site-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { PasswordHasher } from './ports.js';

export class SiteService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly sites: SiteRepository,
    private readonly audit: AuditRepository,
    private readonly hasher: PasswordHasher,
    private readonly roleClaims: RoleClaimRepository,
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
      await this.audit.append(tx, { actorId: p.id, entity: 'site', entityId: site.id, action: 'create', before: null, after: site });
      return site;
    });
  }

  async update(
    p: Principal,
    id: string,
    input: { nameEn?: string | undefined; nameAr?: string | undefined; address?: string | undefined; active?: boolean | undefined },
  ): Promise<SiteRow> {
    this.requireCfo(p);
    return withTransaction(this.pool, async (tx) => {
      const prev = await this.sites.findSite(tx, id);
      if (!prev) throw notFound('Site not found');
      const site = await this.sites.update(tx, id, input);
      if (!site) throw notFound('Site not found');
      await this.audit.append(tx, { actorId: p.id, entity: 'site', entityId: id, action: 'update', before: { nameEn: prev.nameEn, nameAr: prev.nameAr, address: prev.address, active: prev.active }, after: input });
      return site;
    });
  }

  listDepartments(p: Principal) {
    this.requireUserAdmin(p);
    return this.sites.listDepartments(this.pool);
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
    if (!(await this.sites.siteExists(this.pool, input.siteId))) throw invalid('Unknown factory', { siteId: 'unknown' });
    if (input.managerUserId) await this.assertManagerExists(input.managerUserId);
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
    if (input.managerUserId) await this.assertManagerExists(input.managerUserId);
    if (input.siteId && !(await this.sites.siteExists(this.pool, input.siteId))) throw invalid('Unknown factory', { siteId: 'unknown' });
    await withTransaction(this.pool, async (tx) => {
      const prev = await this.sites.findDepartment(tx, id);
      if (!prev) throw notFound('Department not found');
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

  private async assertManagerExists(userId: string): Promise<void> {
    if (!(await this.sites.userExists(this.pool, userId))) throw invalid('Unknown manager account', { managerUserId: 'unknown' });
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
        if (!(await this.sites.departmentExists(tx, input.departmentId))) throw invalid('Unknown department', { departmentId: 'unknown' });
        departmentId = input.departmentId;
      }
      const siteIds = [...new Set(input.siteIds ?? [])];
      if (siteIds.length > 0 && (await this.sites.countExisting(tx, siteIds)) !== siteIds.length) throw invalid('Unknown or inactive site', { siteIds: 'unknown' });
      const user = await this.sites.createUser(tx, { email, fullName: normalizeFullName(input.fullName), passwordHash: await this.hasher.hash(input.password), departmentId });
      await this.claimNewRoles(tx, user.id, [], roles, { siteIds, departmentId });
      const fallback = roles.length > 0 ? roles : [await new RoleRepository().defaultRoleCode(tx)].filter((c): c is string => c !== null);
      await this.sites.replaceUserRoles(tx, user.id, fallback);
      if (siteIds.length > 0) await this.sites.replaceUserSites(tx, user.id, siteIds, p.id);
      await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: user.id, action: 'create', before: null, after: { email, roleCodes: roles } });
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
      await this.audit.append(tx, { actorId: p.id, entity: 'user_roles', entityId: userId, action: 'replace', before: { roleCodes: before }, after: { roleCodes: roles } });
    });
  }

  /** The catalogue rows for the named codes, refusing any code that is not an active role. */
  private async checkedRoles(codes: readonly string[]): Promise<Map<string, RoleRecord>> {
    const catalogue = await new RoleRepository().mapByCodes(this.pool, codes);
    if (!codes.every((r) => catalogue.get(r)?.active)) throw invalid('Unknown role code', { roleCodes: 'unknown' });
    return catalogue;
  }

  /** Claims every critical role the account gains, at the scope its catalogue row names:
      a factory-scoped role claims the account's factory (exactly one must be assigned), a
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
    this.requireCfo(p);
    const unique = [...new Set(siteIds)];
    assertSitesInScope(p, unique);
    await withTransaction(this.pool, async (tx) => {
      await assertUserInScope(tx, p, userId);
      if (unique.length > 0 && (await this.sites.countExisting(tx, unique)) !== unique.length) {
        throw invalid('Unknown or inactive site', { siteIds: 'unknown' });
      }
      const before = await this.sites.siteIdsOf(tx, userId);
      await this.sites.replaceUserSites(tx, userId, unique, p.id);
      await this.audit.append(tx, { actorId: p.id, entity: 'user_sites', entityId: userId, action: 'replace', before: { siteIds: before }, after: { siteIds: unique } });
    });
  }

  private requireCfo(p: Principal): void {
    if (!can(p, 'admin.factories')) throw forbidden('Only a top approver can manage factories');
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
