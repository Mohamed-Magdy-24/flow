import { capabilityMap } from '../capabilities.js';
import { DiffBuilder, expiryDirection } from './shared.js';
import type { CapabilityOverrideSnapshot, Classification, MakerContext, RoleSnapshot } from './types.js';

/** Role catalogue changes and per-person capability overrides. */

/** More holders can claim the role as scope loosens: global < factory < department < none. */
const CLAIM_RANK: { [K in RoleSnapshot['claimScope']]: number } = { global: 0, factory: 1, department: 2, none: 3 };

const roleHasPrivilege = (r: RoleSnapshot): boolean =>
  r.capabilities.length > 0 || r.allSites || r.siteWideView || r.topApprover || r.signupOffered;

/**
 * One role's privilege diff into a shared builder, so a role arriving in a
 * configuration file (#59) is classified by exactly the rules a role edited
 * on screen is. `at` prefixes paths ('' for the role screen, 'role:<code>'
 * inside a file) and `reason` prefixes reasons the same way.
 */
export function addRoleDiff(
  d: DiffBuilder,
  maker: MakerContext,
  before: RoleSnapshot | null,
  after: RoleSnapshot | null,
  at: string,
  reason: string,
): void {
  const path = (field: string): string => (at ? `${at}.${field}` : field);
  if (!before && !after) {
    d.add(at || 'role', null, null, 'unknown', `${reason}:empty-change`);
    return;
  }
  if (!before) {
    // A new role is a new bundle somebody can be handed; an empty, inactive,
    // unclaimable shell grants nothing yet.
    const grants = after!.active && roleHasPrivilege(after!);
    d.add(at || 'role', null, after, grants ? 'expansion' : 'neutral', grants ? `${reason}:created-with-privilege` : `${reason}:created-empty`);
    if (grants && (maker.makerRoles ?? []).includes(after!.code)) d.selfBenefit = true;
    return;
  }
  if (!after) {
    d.add(at || 'role', before, null, 'restrictive', `${reason}:deleted`);
    if (before.topApprover || before.allSites) d.lockoutRisk = true;
    return;
  }
  const start = d.entries.length;
  if (before.code !== after.code) d.add(path('code'), before.code, after.code, 'unknown', `${reason}:code-changed`);
  d.sets(path('capabilities'), before.capabilities, after.capabilities, `${reason}:capabilities`);
  for (const key of after.capabilities) {
    if (!capabilityMap.get(key)?.enforced) d.add(path('capabilities'), before.capabilities, after.capabilities, 'unknown', `${reason}:unknown-capability:${key}`);
  }
  d.wideningFlag(path('active'), before.active, after.active, `${reason}:active`);
  d.wideningFlag(path('allSites'), before.allSites, after.allSites, `${reason}:all-sites`);
  d.wideningFlag(path('siteWideView'), before.siteWideView, after.siteWideView, `${reason}:site-wide-view`);
  d.wideningFlag(path('topApprover'), before.topApprover, after.topApprover, `${reason}:top-approver`);
  d.wideningFlag(path('signupOffered'), before.signupOffered, after.signupOffered, `${reason}:signup-offered`);
  // Administrator-only grant is a guard: raising it restricts, lowering it expands.
  d.guardFlag(path('adminGrantOnly'), before.adminGrantOnly, after.adminGrantOnly, `${reason}:admin-grant-only`);
  if (before.claimScope !== after.claimScope) {
    const looser = CLAIM_RANK[after.claimScope] > CLAIM_RANK[before.claimScope];
    d.add(path('claimScope'), before.claimScope, after.claimScope, looser ? 'expansion' : 'restrictive', `${reason}:claim-scope-${looser ? 'loosened' : 'tightened'}`);
  }
  const expands = d.entries.slice(start).some((e) => e.direction === 'expansion' || e.direction === 'unknown');
  if (expands && (maker.makerRoles ?? []).includes(after.code)) d.selfBenefit = true;
  if (!after.active && before.active && (before.topApprover || before.allSites)) d.lockoutRisk = true;
}

export function classifyRoleChange(
  maker: MakerContext,
  before: RoleSnapshot | null,
  after: RoleSnapshot | null,
): Classification {
  const d = new DiffBuilder();
  addRoleDiff(d, maker, before, after, '', 'role');
  return d.finish(maker);
}

const overrideKey = (o: CapabilityOverrideSnapshot): string => `${o.key}|${o.siteId ?? ''}|${o.departmentId ?? ''}`;

export function classifyCapabilityChange(
  maker: MakerContext,
  targetUserId: string,
  before: readonly CapabilityOverrideSnapshot[],
  after: readonly CapabilityOverrideSnapshot[],
): Classification {
  const d = new DiffBuilder();
  const b = new Map(before.map((o) => [overrideKey(o), o]));
  const a = new Map(after.map((o) => [overrideKey(o), o]));
  for (const o of after) {
    if (!capabilityMap.get(o.key)?.enforced) {
      d.add(`capability:${o.key}`, null, o, 'unknown', `capability:unknown:${o.key}`);
      continue;
    }
    const old = b.get(overrideKey(o));
    if (!old) {
      // A new allow grants; a new deny restricts. A scope move shows up here as the
      // wider grant arriving (and the narrower one leaving, below), so it waits.
      d.add(`capability:${o.key}`, null, o, o.effect === 'allow' ? 'expansion' : 'restrictive', `capability:${o.effect}-added:${o.key}`);
    } else if (old.effect !== o.effect) {
      d.add(`capability:${o.key}`, old, o, o.effect === 'allow' ? 'expansion' : 'restrictive', `capability:effect-${old.effect}-to-${o.effect}:${o.key}`);
    } else {
      const expiry = expiryDirection(o.effect, old.expiresAt, o.expiresAt);
      if (expiry) d.add(`capability:${o.key}.expiresAt`, old.expiresAt, o.expiresAt, expiry, `capability:expiry-moved:${o.key}`);
    }
  }
  for (const o of before) {
    if (a.has(overrideKey(o))) continue;
    // Removing an allow restricts; removing a deny lifts a restriction.
    d.add(`capability:${o.key}`, o, null, o.effect === 'allow' ? 'restrictive' : 'expansion', `capability:${o.effect}-removed:${o.key}`);
  }
  const expands = d.entries.some((e) => e.direction === 'expansion' || e.direction === 'unknown');
  if (expands) {
    d.beneficiaryUserIds.add(targetUserId);
    if (targetUserId === maker.makerId) d.selfBenefit = true;
  }
  return d.finish(maker);
}
