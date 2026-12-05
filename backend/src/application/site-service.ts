import type pg from 'pg';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { ALL_ROLES, ROLE } from '../domain/roles.js';
import { visibleSiteIds, type Principal } from '../domain/authorization.js';
import { assertSitesInScope, assertUserInScope } from './user-scope.js';
import { can } from '../domain/capabilities.js';
import type { SiteRepository, SiteRow } from '../infrastructure/repositories/site-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { PasswordHasher } from './ports.js';

export class SiteService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly sites: SiteRepository,
    private readonly audit: AuditRepository,
    private readonly hasher: PasswordHasher,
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
    if (!can(p, 'admin.userRoles') && !can(p, 'users.suspend') && !can(p, 'users.resetPassword') && !can(p, 'security.sessions')) throw forbidden('Not allowed to list accounts');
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

  async createUser(
    p: Principal,
    input: { email: string; fullName: string; password: string; roleCodes: string[]; departmentId?: string | undefined; siteIds?: string[] | undefined },
  ): Promise<{ id: string }> {
    this.requireUserAdmin(p);
    const roles = [...new Set(input.roleCodes)];
    if (!roles.every((r) => (ALL_ROLES as string[]).includes(r))) throw invalid('Unknown role code', { roleCodes: 'unknown' });
    assertNoTopRoles(roles);
    assertSitesInScope(p, input.siteIds ?? []);
    const email = input.email.trim().toLowerCase();
    const result = await withTransaction(this.pool, async (tx) => {
      if (await this.sites.userEmailExists(tx, email)) throw conflict('A user with this email already exists');
      let departmentId: string | null = null;
      if (input.departmentId) {
        if (!(await this.sites.departmentExists(tx, input.departmentId))) throw invalid('Unknown department', { departmentId: 'unknown' });
        departmentId = input.departmentId;
      }
      const siteIds = [...new Set(input.siteIds ?? [])];
      if (siteIds.length > 0 && (await this.sites.countExisting(tx, siteIds)) !== siteIds.length) throw invalid('Unknown or inactive site', { siteIds: 'unknown' });
      const user = await this.sites.createUser(tx, { email, fullName: input.fullName.trim(), passwordHash: await this.hasher.hash(input.password), departmentId });
      await this.sites.replaceUserRoles(tx, user.id, roles.length > 0 ? roles : ['standard_user']);
      if (siteIds.length > 0) await this.sites.replaceUserSites(tx, user.id, siteIds, p.id);
      await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: user.id, action: 'create', before: null, after: { email, roleCodes: roles } });
      return user;
    });
    return result;
  }

  async assignUserRoles(p: Principal, userId: string, roleCodes: string[]): Promise<void> {
    this.requireUserAdmin(p);
    const roles = [...new Set(roleCodes)];
    if (!roles.every((r) => (ALL_ROLES as string[]).includes(r))) throw invalid('Unknown role code', { roleCodes: 'unknown' });
    assertNoTopRoles(roles);
    if (roles.length === 0) throw invalid('A user needs at least one role', { roleCodes: 'required' });
    if (userId === p.id) throw forbidden('You cannot change your own roles');
    await withTransaction(this.pool, async (tx) => {
      await assertUserInScope(tx, p, userId);
      const before = await this.sites.roleCodesOf(tx, userId);
      if (before.includes(ROLE.CFO) || before.includes(ROLE.GM)) throw forbidden('Top approver accounts cannot be changed here');
      await this.sites.replaceUserRoles(tx, userId, roles);
      await this.audit.append(tx, { actorId: p.id, entity: 'user_roles', entityId: userId, action: 'replace', before: { roleCodes: before }, after: { roleCodes: roles } });
    });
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

/** The CFO and GM decide every other position, but neither can create another CFO or GM. */
function assertNoTopRoles(roles: string[]): void {
  if (roles.includes(ROLE.CFO) || roles.includes(ROLE.GM)) throw invalid('Top approval roles cannot be granted', { roleCodes: 'forbidden' });
}
