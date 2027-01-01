import type pg from 'pg';
import { conflict, invalid } from '../shared/errors.js';
import { normalizeEmail, normalizeFullName } from '../domain/identity-text.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import { assertSitesInScope } from './user-scope.js';
import { markGuidesPending } from './guide-state.js';
import { assertNoTopRoles } from './site-service/user-roles-and-sites.js';
import type { Principal } from '../domain/authorization.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { PrivilegeChangeService } from './privilege-change-service.js';
import { dryRun, pendingOutcome, type PendingPrivilegeOutcome } from './privilege-outcome.js';
import { AccountStatus } from '../domain/account-status.js';
import {
  accountAccessBase,
  classifyAccessBase,
  isAccessBase,
  type AccessBase,
} from './account-access-privilege.js';
import type { CreateUserInput, SiteService } from './site-service/site-service.js';

/**
 * Maker-checker for admin-created accounts. The maker sets the password, so a
 * new account's grants are effectively the maker's until a checker approves:
 * the account is created bare and disabled, the grant waits as an
 * account-access proposal, and approval applies roles/sites/department and
 * activates it. The password never enters the payload.
 */
export async function gateCreateUser(
  svc: SiteService, privilege: PrivilegeChangeService, p: Principal, input: CreateUserInput,
): Promise<{ id: string } & PendingPrivilegeOutcome> {
  svc.requireUserAdmin(p);
  const roles = [...new Set(input.roleCodes)];
  const siteIds = [...new Set(input.siteIds ?? [])];
  return withTransaction(svc.pool, async (tx) => {
    const after = await dryRun(tx, async () => {
      const user = await svc.applyCreateUser(tx, p, input);
      return accountAccessBase(tx, user.id);
    });
    if (!isAccessBase(after)) throw new Error('created account vanished in dry run');
    const bare: AccessBase = {
      status: AccountStatus.Disabled,
      access: { roleCodes: [], typeCodes: [], siteIds: [], departmentId: null },
      paper: [],
    };
    const classification = classifyAccessBase(p.id, 'new-account', bare, after);
    const user = await svc.createBareUser(tx, p, input);
    const base = await accountAccessBase(tx, user.id);
    const id = await privilege.proposeTx(tx, {
      kind: 'account-access', operation: 'create-user', makerId: p.id, targetId: user.id, classification,
      beneficiaryUserId: user.id, subject: { kind: 'person', userId: user.id },
      payload: {
        userId: user.id,
        createGrant: { roleCodes: roles, siteIds, departmentId: input.departmentId ?? null },
        email: normalizeEmail(input.email),
      },
      baseSnapshot: base,
    });
    return { id: user.id, ...pendingOutcome(id, classification) };
  });
}

/** The bare account a pending create-user proposal waits on: disabled, no grants. */
export async function createBareUser(svc: SiteService, tx: pg.PoolClient, p: Principal, input: CreateUserInput): Promise<{ id: string }> {
    const email = normalizeEmail(input.email);
    if (await svc.sites.userEmailExists(tx, email)) throw conflict('A user with this email already exists');
    const user = await svc.sites.createUser(tx, { email, fullName: normalizeFullName(input.fullName), passwordHash: await svc.hasher.hash(input.password), departmentId: null });
    await tx.query(`UPDATE users SET status = 'disabled' WHERE id = $1`, [user.id]);
    await svc.audit.append(tx, { actorId: p.id, entity: 'user', entityId: user.id, action: 'create', before: null, after: { email, roleCodes: [], pendingChecker: true } });
    return user;
}

/** Approval of a create-user proposal: grants land and the account activates, as the maker. */
export async function applyCreateGrant(svc: SiteService, tx: pg.PoolClient, p: Principal, userId: string, grant: { roleCodes: string[]; siteIds: string[]; departmentId: string | null }): Promise<void> {
    svc.requireUserAdmin(p);
    const roles = [...new Set(grant.roleCodes)];
    assertNoTopRoles(await svc.checkedRoles(roles), p);
    assertSitesInScope(p, grant.siteIds);
    if (grant.departmentId) {
      const dept = await tx.query('SELECT site_id FROM departments WHERE id = $1', [grant.departmentId]);
      if (!dept.rows.length || !grant.siteIds.includes(dept.rows[0].site_id as string)) {
        throw invalid('The department must belong to one of the granted locations', { departmentId: 'unknown' });
      }
    }
    if (grant.siteIds.length > 0 && (await svc.sites.countExisting(tx, grant.siteIds)) !== grant.siteIds.length) throw invalid('Unknown or inactive location', { siteIds: 'unknown' });
    await svc.claimNewRoles(tx, userId, [], roles, { siteIds: grant.siteIds, departmentId: grant.departmentId });
    const fallback = roles.length > 0 ? roles : [await new RoleRepository().defaultRoleCode(tx)].filter((c): c is string => c !== null);
    await svc.sites.replaceUserRoles(tx, userId, fallback);
    if (grant.siteIds.length > 0) await svc.sites.replaceUserSites(tx, userId, grant.siteIds, p.id);
    await tx.query(`UPDATE users SET department_id = $2, status = 'active', updated_at = now() WHERE id = $1`, [userId, grant.departmentId]);
    const guides = await markGuidesPending(tx, svc.notifications, userId, { gainedRoles: fallback });
    await svc.audit.append(tx, { actorId: p.id, entity: 'user', entityId: userId, action: 'create-grant', before: { status: AccountStatus.Disabled, roleCodes: [] }, after: { status: AccountStatus.Active, roleCodes: roles, siteIds: grant.siteIds, pendingGuideRoles: guides.pendingGuideRoles } });
    // His section 15: a new person in a department is announced to that department, and the notice names
    // them and where they landed, so the notice can open their profile.
    if (grant.departmentId) {
      const who = await tx.query('SELECT full_name FROM users WHERE id = $1', [userId]);
      const mates = await tx.query(
        "SELECT id FROM users WHERE department_id = $1 AND status = 'active' AND id <> $2",
        [grant.departmentId, userId],
      );
      const dept = await tx.query('SELECT name_en, name_ar FROM departments WHERE id = $1', [grant.departmentId]);
      await svc.notifications.insertMany(tx, mates.rows.map((row) => ({
        userId: row.id as string, documentId: null, event: 'new_member',
        payload: {
          userId, name: who.rows[0]?.full_name ?? null,
          departmentName: dept.rows[0]?.name_en ?? null, departmentNameAr: dept.rows[0]?.name_ar ?? null,
        },
      })));
    }
}
