import type pg from 'pg';
import { forbidden, forbiddenBecause } from '../shared/errors.js';
import { can, type CapabilityKey } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import {
  classifyPrivilegeChange,
  type AccountAccessSnapshot,
  type Classification,
  type PaperGrantSnapshot,
} from '../domain/privilege-change/classify.js';
import type { PaperGrantInput } from '../domain/paper-permissions.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { assertSitesInScope, assertUserInScope } from './user-scope.js';
import type { PrivilegeApplier, PrivilegeChangeService } from './privilege-change-service.js';
import { dryRun, mergeClassifications, pendingOutcome, type PendingPrivilegeOutcome } from './privilege-outcome.js';
import { AccountStatus } from '../domain/account-status.js';
import type { PrivilegeChangeRow } from '../infrastructure/repositories/privilege-change-repository.js';
import type { AccountAccessService } from './account-access-service.js';
import type { AccountLifecycleService } from './account-lifecycle-service.js';
import type { SiteService } from './site-service.js';

export interface AccountAccessInput {
  typeCodes: string[];
  siteIds: string[];
  roleCodes?: string[] | undefined;
  departmentId?: string | null | undefined;
  paperPermissions?: PaperGrantInput[] | undefined;
}

/** Every surface that replaces what an account holds, as one payload union. */
export type AccountAccessPayload =
  | { userId: string; input: AccountAccessInput }
  | { userId: string; roleCodes: string[] }
  | { userId: string; siteIds: string[] }
  | { userId: string; createGrant: { roleCodes: string[]; siteIds: string[]; departmentId: string | null } }
  | { userId: string; reactivate: true };

export interface AccessBase {
  status: string;
  access: AccountAccessSnapshot;
  paper: PaperGrantSnapshot[];
}

/** What the account holds now, sorted so the base hash is stable; null when gone. */
export async function accountAccessBase(tx: pg.PoolClient, userId: string): Promise<AccessBase | { missing: string }> {
  const u = await tx.query('SELECT department_id, status FROM users WHERE id = $1', [userId]);
  if (!u.rows.length || u.rows[0].status === AccountStatus.Deleted) return { missing: userId };
  const r = await tx.query(
    `SELECT COALESCE((SELECT array_agg(ro.code ORDER BY ro.code) FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id WHERE ur.user_id = $1), '{}') AS roles,
            COALESCE((SELECT array_agg(t.code ORDER BY t.code) FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id WHERE g.user_id = $1), '{}') AS types,
            COALESCE((SELECT array_agg(site_id ORDER BY site_id) FROM user_sites WHERE user_id = $1), '{}') AS sites`,
    [userId],
  );
  const paper = await tx.query(
    'SELECT permission, site_id, counterpart_site_id FROM paper_permissions WHERE user_id = $1 ORDER BY permission, site_id, counterpart_site_id',
    [userId],
  );
  return {
    status: u.rows[0].status as string,
    access: {
      roleCodes: r.rows[0].roles, typeCodes: r.rows[0].types, siteIds: r.rows[0].sites,
      departmentId: (u.rows[0].department_id as string | null) ?? null,
    },
    paper: paper.rows.map((x) => ({
      permission: x.permission as string, siteId: x.site_id as string,
      counterpartSiteId: (x.counterpart_site_id as string | null) ?? null,
    })),
  };
}

export const isAccessBase = (b: AccessBase | { missing: string }): b is AccessBase => 'access' in b;

/** Access and paper rights classified together: a factory grant restores default paper rights. */
export function classifyAccessBase(makerId: string, userId: string, before: AccessBase, after: AccessBase): Classification {
  const merged = mergeClassifications(
    classifyPrivilegeChange({ kind: 'account-access', makerId, targetUserId: userId, before: before.access, after: after.access }),
    classifyPrivilegeChange({ kind: 'paper-permissions', makerId, targetUserId: userId, before: before.paper, after: after.paper }),
  );
  if (before.status !== AccountStatus.Active && after.status === AccountStatus.Active) {
    // Reactivation restores everything the account holds; the snapshots alone miss it.
    return mergeClassifications(merged, {
      decision: 'pending', classification: 'expansion', reasons: ['account-access:reactivated'],
      diff: [{ path: 'status', before: before.status, after: after.status, direction: 'expansion', reason: 'account-access:reactivated' }],
      selfBenefit: makerId === userId, beneficiaryUserIds: [userId], lockoutRisk: false,
    });
  }
  return merged;
}

/** Removing roles can take a checker away; one must survive for each admin right. */
export async function assertAccessCheckerSurvives(
  privilege: PrivilegeChangeService, tx: pg.PoolClient, before: AccessBase, after: AccessBase,
): Promise<void> {
  if (before.access.roleCodes.join(',') === after.access.roleCodes.join(',')) return;
  await privilege.assertCheckerSurvives(tx, ['admin.access']);
  await privilege.assertCheckerSurvives(tx, ['admin.userRoles']);
}

/**
 * Maker-checker gate shared by the account-access surfaces (access screen,
 * role/site assignment, reactivation). The dry-run apply is classified; an
 * expansion is proposed and nothing is applied, a restrictive change lands.
 */
export async function gateAccountAccessChange(
  privilege: PrivilegeChangeService, pool: pg.Pool, p: Principal, userId: string,
  operation: string, payload: AccountAccessPayload,
  apply: (tx: pg.PoolClient) => Promise<void>,
): Promise<PendingPrivilegeOutcome | null> {
  return withTransaction(pool, async (tx) => {
    const before = await accountAccessBase(tx, userId);
    const after = await dryRun(tx, async () => {
      await apply(tx);
      return accountAccessBase(tx, userId);
    });
    if (!isAccessBase(before) || !isAccessBase(after)) throw forbidden('User not found');
    const classification = classifyAccessBase(p.id, userId, before, after);
    if (classification.decision === 'pending') {
      const id = await privilege.proposeTx(tx, {
        kind: 'account-access', operation, makerId: p.id, targetId: userId, classification,
        beneficiaryUserId: userId, subject: { kind: 'person', userId },
        payload: payload as unknown as {[key: string]: unknown}, baseSnapshot: before,
      });
      return pendingOutcome(id, classification);
    }
    await apply(tx);
    const applied = await accountAccessBase(tx, userId);
    if (isAccessBase(applied)) await assertAccessCheckerSurvives(privilege, tx, before, applied);
    return null;
  });
}

export async function gateAccountAccess(
  svc: AccountAccessService, privilege: PrivilegeChangeService,
  p: Principal, userId: string, input: AccountAccessInput,
): Promise<PendingPrivilegeOutcome | null> {
  svc.requireAccess(p);
  return gateAccountAccessChange(privilege, svc.pool, p, userId, 'replace', { userId, input },
    (tx) => svc.applyAccess(tx, p, userId, input));
}

export interface AccountAccessApplierDeps {
  account: AccountAccessService;
  lifecycle: AccountLifecycleService;
  site: () => SiteService;
}

export function accountAccessPrivilegeApplier(
  deps: AccountAccessApplierDeps, privilege: PrivilegeChangeService,
): PrivilegeApplier {
  const payloadOf = (row: PrivilegeChangeRow) => row.payload as unknown as AccountAccessPayload;
  const checkerCaps = (payload: AccountAccessPayload): readonly CapabilityKey[] => {
    if ('reactivate' in payload) return ['users.suspend'];
    if ('roleCodes' in payload || 'createGrant' in payload) return ['admin.userRoles'];
    if ('input' in payload && payload.input.roleCodes) return ['admin.userRoles'];
    return ['admin.access'];
  };
  return {
    // Roles carry approval authority: a role change is checked by a top approver,
    // types/factories/department by whoever grants access, reactivation by
    // whoever may suspend.
    checkerCapabilities: (row) => checkerCaps(payloadOf(row)),
    assertChecker: async (tx, checker, row) => {
      const payload = payloadOf(row);
      const caps = checkerCaps(payload);
      if (!caps.some((cap) => can(checker, cap))) throw forbiddenBecause('cannot_check_change', 'Checking this change is not open to your account');
      if (!('createGrant' in payload)) await assertUserInScope(tx, checker, payload.userId);
      const siteIds = 'siteIds' in payload ? payload.siteIds
        : 'createGrant' in payload ? payload.createGrant.siteIds
        : 'input' in payload ? payload.input.siteIds : [];
      assertSitesInScope(checker, siteIds);
      if ('input' in payload && payload.input.paperPermissions) {
        assertSitesInScope(checker, payload.input.paperPermissions.flatMap((g) => [g.siteId, ...(g.counterpartSiteId ? [g.counterpartSiteId] : [])]));
      }
      if (!can(checker, 'admin.userRoles') && !('reactivate' in payload)) {
        const held = await tx.query(
          'SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND NOT r.is_default',
          [payload.userId],
        );
        if (held.rows.length) throw forbiddenBecause('needs_top_approver', 'Only a top approver can check accounts that hold approval roles');
      }
    },
    currentBase: (tx, row) => accountAccessBase(tx, payloadOf(row).userId),
    apply: async (tx, maker, row) => {
      const payload = payloadOf(row);
      const before = await accountAccessBase(tx, payload.userId);
      if ('input' in payload) await deps.account.applyAccess(tx, maker, payload.userId, payload.input);
      else if ('roleCodes' in payload) await deps.site().applyAssignUserRoles(tx, maker, payload.userId, payload.roleCodes);
      else if ('siteIds' in payload) await deps.site().applyAssignUserSites(tx, maker, payload.userId, payload.siteIds);
      else if ('createGrant' in payload) await deps.site().applyCreateGrant(tx, maker, payload.userId, payload.createGrant);
      else await deps.lifecycle.applySetStatus(tx, maker, payload.userId, 'active');
      const after = await accountAccessBase(tx, payload.userId);
      if (isAccessBase(before) && isAccessBase(after)) await assertAccessCheckerSurvives(privilege, tx, before, after);
      return { userId: payload.userId, access: isAccessBase(after) ? after.access : null };
    },
  };
}
