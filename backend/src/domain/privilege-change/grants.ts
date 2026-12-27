import { directionOf } from '../paper-permissions.js';
import { DiffBuilder } from './shared.js';
import type {
  AccessGrantSets,
  AccountAccessSnapshot,
  Classification,
  MakerContext,
  PaperGrantSnapshot,
} from './types.js';

/** Account access sets, paper rights, and access-request decisions. */

export function classifyAccountAccessChange(
  maker: MakerContext,
  targetUserId: string,
  before: AccountAccessSnapshot,
  after: AccountAccessSnapshot,
): Classification {
  const d = new DiffBuilder();
  d.sets('roleCodes', before.roleCodes, after.roleCodes, 'account-access:roles');
  d.sets('typeCodes', before.typeCodes, after.typeCodes, 'account-access:types');
  d.sets('siteIds', before.siteIds, after.siteIds, 'account-access:sites');
  if (before.departmentId !== after.departmentId) {
    if (before.departmentId === null) d.add('departmentId', null, after.departmentId, 'expansion', 'account-access:department-added');
    else if (after.departmentId === null) d.add('departmentId', before.departmentId, null, 'restrictive', 'account-access:department-removed');
    // A different department is new reach the old one did not have.
    else d.add('departmentId', before.departmentId, after.departmentId, 'unknown', 'account-access:department-changed');
  }
  const expands = d.entries.some((e) => e.direction === 'expansion' || e.direction === 'unknown');
  if (expands) {
    d.beneficiaryUserIds.add(targetUserId);
    if (targetUserId === maker.makerId) d.selfBenefit = true;
  }
  return d.finish(maker);
}

const grantKey = (g: PaperGrantSnapshot): string => `${g.permission}|${g.siteId}|${g.counterpartSiteId ?? ''}`;

export function classifyPaperPermissionChange(
  maker: MakerContext,
  targetUserId: string,
  before: readonly PaperGrantSnapshot[],
  after: readonly PaperGrantSnapshot[],
): Classification {
  const d = new DiffBuilder();
  const b = new Set(before.map(grantKey));
  const a = new Set(after.map(grantKey));
  for (const g of after) {
    if (!directionOf(g.permission)) {
      d.add(`paper:${g.permission}`, null, g, 'unknown', `paper-permissions:unknown:${g.permission}`);
    } else if (!b.has(grantKey(g))) {
      d.add(`paper:${g.permission}`, null, g, 'expansion', `paper-permissions:added:${g.permission}`);
    }
  }
  for (const g of before) {
    if (!a.has(grantKey(g))) d.add(`paper:${g.permission}`, g, null, 'restrictive', `paper-permissions:removed:${g.permission}`);
  }
  const expands = d.entries.some((e) => e.direction === 'expansion' || e.direction === 'unknown');
  if (expands) {
    d.beneficiaryUserIds.add(targetUserId);
    if (targetUserId === maker.makerId) d.selfBenefit = true;
  }
  return d.finish(maker);
}

/** Roles/capabilities that may never ride an access request, asked or not. */
const NEVER_VIA_REQUEST_ROLES = new Set(['cfo', 'gm', 'administrator']);

/**
 * An access request already has a maker (the requester) and a checker (the approver),
 * so granting what was asked — or less — lands at once. Granting beyond the ask makes
 * the approver the maker of the excess, so the whole decision waits for a second
 * checker. Removals bundled with an excess wait with it, atomically.
 */
export function classifyAccessRequestDecision(
  maker: MakerContext,
  requesterId: string,
  asked: AccessGrantSets,
  grantedAdditions: AccessGrantSets,
  removals: Partial<AccessGrantSets> = {},
): Classification {
  const d = new DiffBuilder();
  const dimensions = ['roleCodes', 'typeCodes', 'siteIds', 'capabilityKeys'] as const;
  let beyond = false;
  for (const dim of dimensions) {
    const askedSet = new Set(asked[dim]);
    const excess = grantedAdditions[dim].filter((x) => !askedSet.has(x));
    if (excess.length) {
      beyond = true;
      d.add(dim, [...asked[dim]], [...grantedAdditions[dim]], 'expansion', `access-request:beyond-ask:${dim}:${[...new Set(excess)].sort().join(',')}`);
    }
    const removed = removals[dim] ?? [];
    if (removed.length) d.add(dim, [...removed], [], 'restrictive', `access-request:removed:${dim}:${[...removed].sort().join(',')}`);
  }
  for (const role of grantedAdditions.roleCodes) {
    if (NEVER_VIA_REQUEST_ROLES.has(role)) {
      d.add('roleCodes', [...asked.roleCodes], [...grantedAdditions.roleCodes], 'unknown', `access-request:top-role:${role}`);
    }
  }
  if (grantedAdditions.capabilityKeys.includes('users.delete')) {
    d.add('capabilityKeys', [...asked.capabilityKeys], [...grantedAdditions.capabilityKeys], 'unknown', 'access-request:users-delete');
  }
  if (!beyond && d.entries.length === 0) {
    d.add('grant', asked, grantedAdditions, 'neutral', 'access-request:as-asked');
  }
  if (beyond || d.entries.some((e) => e.direction === 'unknown')) {
    d.beneficiaryUserIds.add(requesterId);
    if (requesterId === maker.makerId) d.selfBenefit = true;
  }
  return d.finish(maker);
}
