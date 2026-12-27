import type pg from 'pg';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import { CHECKER_CAPABILITIES, classifyPrivilegeChange, type RoleSnapshot } from '../domain/privilege-change/classify.js';
import type { Principal } from '../domain/authorization.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { dryRun, pendingOutcome, type PendingPrivilegeOutcome } from './privilege-outcome.js';
import type { RoleRecord } from '../domain/roles.js';
import type { PrivilegeApplier, PrivilegeChangeService } from './privilege-change-service.js';
import type { PrivilegeChangeRow } from '../infrastructure/repositories/privilege-change-repository.js';
import type { RoleInput, RoleService, RoleUpdate } from './role-service.js';

/** Maker-checker wiring for the role catalogue: snapshots, base, checker, apply. */

export const roleSnapshotOf = (role: RoleRecord): RoleSnapshot => ({
  code: role.code, active: role.active, allSites: role.allSites, siteWideView: role.siteWideView,
  topApprover: role.topApprover, adminGrantOnly: role.adminGrantOnly, signupOffered: role.signupOffered,
  claimScope: role.claimScope, capabilities: [...role.capabilities].sort(),
});

/** The base a proposal is made against: the snapshot plus the names, so any edit moves it. */
export const roleBaseOf = (role: RoleRecord): {[key: string]: unknown} => ({
  ...roleSnapshotOf(role), nameEn: role.nameEn, nameAr: role.nameAr, isSystem: role.isSystem,
});

/** A bundle or flag change that could take the last checker away must leave one standing. */
export async function assertRoleCheckerSurvives(
  privilege: PrivilegeChangeService, tx: pg.PoolClient,
  before: RoleSnapshot | null, after: RoleSnapshot | null,
): Promise<void> {
  const touches = [before, after].some((r) => r && (
    r.capabilities.some((c) => CHECKER_CAPABILITIES.includes(c)) || r.topApprover || r.allSites));
  if (touches) await privilege.assertCheckerSurvives(tx, ['admin.userRoles']);
}

type RolePayload =
  | { operation: 'create'; input: RoleInput }
  | { operation: 'update'; code: string; input: RoleUpdate };

const raises = (payload: RolePayload, base: {[key: string]: unknown} | null): boolean => {
  const input = payload.input;
  return (input.topApprover && base?.topApprover !== true)
    || (input.allSites && base?.allSites !== true)
    || (input.adminGrantOnly && base?.adminGrantOnly !== true);
};

export function rolePrivilegeApplier(svc: RoleService, privilege: PrivilegeChangeService): PrivilegeApplier {
  return {
    checkerCapabilities: () => ['admin.userRoles'],
    assertChecker: async (_tx, checker, row: PrivilegeChangeRow) => {
      svc.requireRoleAdmin(checker);
      // Raising a role past the grant rules takes the Administrator on both sides.
      const payload = row.payload as unknown as RolePayload;
      if (raises(payload, row.baseSnapshot as {[key: string]: unknown} | null) && !can(checker, 'users.delete')) {
        throw forbidden('Only the Administrator can check a role raised to top approver, all-factories, or administrator-grant-only');
      }
    },
    currentBase: async (tx, row: PrivilegeChangeRow) => {
      const payload = row.payload as unknown as RolePayload;
      const code = payload.operation === 'create' ? payload.input.code : payload.code;
      const role = await svc.roles.byCode(tx, code);
      if (payload.operation === 'create') return role ? { exists: code } : null;
      return role ? roleBaseOf(role) : { missing: code };
    },
    apply: async (tx, maker, row: PrivilegeChangeRow) => {
      const payload = row.payload as unknown as RolePayload;
      const before = payload.operation === 'update' ? await svc.roles.byCode(tx, payload.code) : null;
      const role = payload.operation === 'create'
        ? await svc.applyCreate(tx, maker, payload.input)
        : await svc.applyUpdate(tx, maker, payload.code, payload.input);
      await assertRoleCheckerSurvives(privilege, tx, before ? roleSnapshotOf(before) : null, roleSnapshotOf(role));
      return { id: role.id, code: role.code };
    },
  };
}

/** Expansion (a bundle or flag anybody gains) waits; restrictive/neutral lands at once. */
export async function gateRoleCreate(
  svc: RoleService, privilege: PrivilegeChangeService, p: Principal, input: RoleInput,
): Promise<RoleRecord | PendingPrivilegeOutcome> {
  svc.requireRoleAdmin(p);
  const code = input.code.trim().toLowerCase();
  if (!/^[a-z][a-z0-9_]{1,59}$/.test(code)) throw invalid('Role code must be lower-case letters, digits and underscores', { code: 'format' });
  const normalised = { ...input, code };
  return withTransaction(svc.pool, async (tx) => {
    const after = await dryRun(tx, async () => roleSnapshotOf(await svc.applyCreate(tx, p, normalised)));
    const classification = classifyPrivilegeChange({ kind: 'role', makerId: p.id, makerRoles: p.roles, before: null, after });
    if (classification.decision === 'pending') {
      const id = await privilege.proposeTx(tx, {
        kind: 'role', operation: 'create', makerId: p.id, targetId: null, classification,
        beneficiaryUserId: null, subject: { kind: 'role', roleCode: code },
        payload: { operation: 'create', input: normalised }, baseSnapshot: null,
      });
      return pendingOutcome(id, classification);
    }
    const role = await svc.applyCreate(tx, p, normalised);
    await assertRoleCheckerSurvives(privilege, tx, null, roleSnapshotOf(role));
    return role;
  });
}

export async function gateRoleUpdate(
  svc: RoleService, privilege: PrivilegeChangeService, p: Principal, code: string, input: RoleUpdate,
): Promise<RoleRecord | PendingPrivilegeOutcome> {
  svc.requireRoleAdmin(p);
  return withTransaction(svc.pool, async (tx) => {
    await tx.query('SELECT id FROM roles WHERE code = $1 FOR UPDATE', [code]);
    const before = await svc.roles.byCode(tx, code);
    if (!before) throw notFound('Role not found');
    const after = await dryRun(tx, async () => roleSnapshotOf(await svc.applyUpdate(tx, p, code, input)));
    const classification = classifyPrivilegeChange({
      kind: 'role', makerId: p.id, makerRoles: p.roles, before: roleSnapshotOf(before), after,
    });
    if (classification.decision === 'pending') {
      const id = await privilege.proposeTx(tx, {
        kind: 'role', operation: 'update', makerId: p.id, targetId: before.id, classification,
        beneficiaryUserId: null, subject: { kind: 'role', roleCode: code },
        payload: { operation: 'update', code, input }, baseSnapshot: roleBaseOf(before),
      });
      return pendingOutcome(id, classification);
    }
    const role = await svc.applyUpdate(tx, p, code, input);
    await assertRoleCheckerSurvives(privilege, tx, roleSnapshotOf(before), roleSnapshotOf(role));
    return role;
  });
}
