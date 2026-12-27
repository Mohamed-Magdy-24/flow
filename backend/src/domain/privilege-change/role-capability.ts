import { capabilityMap } from '../capabilities.js';
import { DiffBuilder, expiryDirection } from './shared.js';
import type { CapabilityOverrideSnapshot, Classification, MakerContext, RoleSnapshot } from './types.js';

/** Role catalogue changes and per-person capability overrides. */

/** More holders can claim the role as scope loosens: global < factory < department < none. */
const CLAIM_RANK: Record<RoleSnapshot['claimScope'], number> = { global: 0, factory: 1, department: 2, none: 3 };

const roleHasPrivilege = (r: RoleSnapshot): boolean =>
  r.capabilities.length > 0 || r.allSites || r.siteWideView || r.topApprover || r.signupOffered;

export function classifyRoleChange(
  maker: MakerContext,
  before: RoleSnapshot | null,
  after: RoleSnapshot | null,
): Classification {
  const d = new DiffBuilder();
  if (!before && !after) {
    d.add('role', null, null, 'unknown', 'role:empty-change');
    return d.finish(maker);
  }
  if (!before) {
    // A new role is a new bundle somebody can be handed; an empty, inactive,
    // unclaimable shell grants nothing yet.
    const grants = after!.active && roleHasPrivilege(after!);
    d.add('role', null, after, grants ? 'expansion' : 'neutral', grants ? 'role:created-with-privilege' : 'role:created-empty');
    if (grants && (maker.makerRoles ?? []).includes(after!.code)) d.selfBenefit = true;
    return d.finish(maker);
  }
  if (!after) {
    d.add('role', before, null, 'restrictive', 'role:deleted');
    if (before.topApprover || before.allSites) d.lockoutRisk = true;
    return d.finish(maker);
  }
  if (before.code !== after.code) d.add('code', before.code, after.code, 'unknown', 'role:code-changed');
  d.sets('capabilities', before.capabilities, after.capabilities, 'role:capabilities');
  for (const key of after.capabilities) {
    if (!capabilityMap.get(key)?.enforced) d.add('capabilities', before.capabilities, after.capabilities, 'unknown', `role:unknown-capability:${key}`);
  }
  d.wideningFlag('active', before.active, after.active, 'role:active');
  d.wideningFlag('allSites', before.allSites, after.allSites, 'role:all-sites');
  d.wideningFlag('siteWideView', before.siteWideView, after.siteWideView, 'role:site-wide-view');
  d.wideningFlag('topApprover', before.topApprover, after.topApprover, 'role:top-approver');
  d.wideningFlag('signupOffered', before.signupOffered, after.signupOffered, 'role:signup-offered');
  // Administrator-only grant is a guard: raising it restricts, lowering it expands.
  d.guardFlag('adminGrantOnly', before.adminGrantOnly, after.adminGrantOnly, 'role:admin-grant-only');
  if (before.claimScope !== after.claimScope) {
    const looser = CLAIM_RANK[after.claimScope] > CLAIM_RANK[before.claimScope];
    d.add('claimScope', before.claimScope, after.claimScope, looser ? 'expansion' : 'restrictive', `role:claim-scope-${looser ? 'loosened' : 'tightened'}`);
  }
  const expands = d.entries.some((e) => e.direction === 'expansion' || e.direction === 'unknown');
  if (expands && (maker.makerRoles ?? []).includes(after.code)) d.selfBenefit = true;
  if (!after.active && before.active && (before.topApprover || before.allSites)) d.lockoutRisk = true;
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
