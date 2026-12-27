import { forbidden, invalid, notFound } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { RoleRecord } from '../../domain/roles.js';
import { isClaimedScope } from '../../domain/role-claims.js';
import { RoleRepository } from '../../infrastructure/repositories/role-repository.js';
import { scopeAllowsSite, siteScope, type Principal } from '../../domain/authorization.js';
import { assertSitesInScope, assertUserInScope, stopBoundCallsForRemovedSites } from '../user-scope.js';
import { can } from '../../domain/capabilities.js';
import { markGuidesPending } from '../guide-state.js';
import { SiteService } from './site-service.js';
import { gateAccountAccessChange } from '../account-access-privilege.js';
import { requirePrivilege, type PendingPrivilegeOutcome } from '../privilege-outcome.js';
import type pg from 'pg';

export const __SiteService_assignUserRoles: SiteService['assignUserRoles'] = async function(this: SiteService, p: Principal, userId: string, roleCodes: string[]): Promise<PendingPrivilegeOutcome | null> {
    const roles = [...new Set(roleCodes)];
    return gateAccountAccessChange(requirePrivilege(this.privilege), this.pool, p, userId,
      'assign-roles', { userId, roleCodes: roles }, (tx) => this.applyAssignUserRoles(tx, p, userId, roles));
  };

export const __SiteService_applyAssignUserRoles: SiteService['applyAssignUserRoles'] = async function(this: SiteService, tx: pg.PoolClient, p: Principal, userId: string, roleCodes: string[]) {
    this.requireUserAdmin(p);
    const roles = [...new Set(roleCodes)];
    assertNoTopRoles(await this.checkedRoles(roles), p);
    if (roles.length === 0) throw invalid('A user needs at least one role', { roleCodes: 'required' });
    if (userId === p.id) throw forbidden('You cannot change your own roles');
    {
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
    }
  };

export const __SiteService_updateDepartment: SiteService['updateDepartment'] = async function(this: SiteService, p: Principal, id: string, input: { nameEn?: string | undefined; nameAr?: string | undefined; siteId?: string | undefined; managerUserId?: string | null | undefined }) {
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
  };

export const __SiteService_assignUserSites: SiteService['assignUserSites'] = async function(this: SiteService, p: Principal, userId: string, siteIds: string[]): Promise<PendingPrivilegeOutcome | null> {
    const unique = [...new Set(siteIds)];
    return gateAccountAccessChange(requirePrivilege(this.privilege), this.pool, p, userId,
      'assign-sites', { userId, siteIds: unique }, (tx) => this.applyAssignUserSites(tx, p, userId, unique));
  };

export const __SiteService_applyAssignUserSites: SiteService['applyAssignUserSites'] = async function(this: SiteService, tx: pg.PoolClient, p: Principal, userId: string, siteIds: string[]) {
    // Assigning locations is the access right (admin.access), the same gate
    // setAccess applies to the same grant — not admin.factories, which is
    // creating locations. The route and the service now name one right.
    if (!can(p, 'admin.access')) throw forbidden('Only the finance manager or a top approver can assign locations');
    const unique = [...new Set(siteIds)];
    assertSitesInScope(p, unique);
    {
      await assertUserInScope(tx, p, userId);
      if (unique.length > 0 && (await this.sites.countExisting(tx, unique)) !== unique.length) {
        throw invalid('Unknown or inactive location', { siteIds: 'unknown' });
      }
      const before = await this.sites.siteIdsOf(tx, userId);
      // A scoped administrator replaces only the locations in their scope;
      // grants in locations they do not administer are preserved, not stripped.
      const vis = siteScope(p);
      const preserved = before.filter((s) => !scopeAllowsSite(vis,s));
      const effective = [...new Set([...unique, ...preserved])];
      await this.sites.replaceUserSites(tx, userId, effective, p.id);
      const stoppedBoundCalls = await stopBoundCallsForRemovedSites(tx, userId, before.filter((s) => !effective.includes(s)));
      await this.audit.append(tx, { actorId: p.id, entity: 'user_sites', entityId: userId, action: 'replace', before: { siteIds: before }, after: { siteIds: effective, stoppedBoundCalls } });
    }
  };

export const __SiteService_create: SiteService['create'] = async function(this: SiteService, p: Principal, input: { code: string; nameEn: string; nameAr: string; address?: string | undefined }) {
    this.requireCfo(p);
    return withTransaction(this.pool, async (tx) => {
      const site = await this.sites.create(tx, input);
      // A creator whose reach is scoped (the admin.factories right granted to
      // one location's account) must be able to staff the location they just
      // made: assign them to it. Cross-location accounts already reach it and
      // are not assigned, so their own location list stays clean. Locations
      // are data — any code, any count; nothing here names one.
      const vis = siteScope(p);
      const assignedCreator = vis.kind!=='all';
      if (assignedCreator) {
        const mine = await this.sites.siteIdsOf(tx, p.id);
        await this.sites.replaceUserSites(tx, p.id, [...new Set([...mine, site.id])], p.id);
      }
      await this.audit.append(tx, { actorId: p.id, entity: 'site', entityId: site.id, action: 'create', before: null, after: { ...site, assignedCreator } });
      return site;
    });
  };

export function assertNoTopRoles(catalogue: Map<string, RoleRecord>, p: Principal): void {
  if (can(p, 'users.delete')) return;
  if ([...catalogue.values()].some((r) => r.adminGrantOnly)) throw invalid('Top approval roles cannot be granted', { roleCodes: 'forbidden' });
}
