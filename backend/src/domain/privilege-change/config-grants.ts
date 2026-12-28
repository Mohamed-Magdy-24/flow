import { isKnownAction } from '../rules/actions.js';
import type { DiffBuilder } from './shared.js';
import { CHECKER_CAPABILITIES, type ConfigSnapshot, type MakerContext } from './types.js';

/**
 * Department managers, delegations and manual access rules in a
 * configuration file (#59),
 * classified like the screens that write them: a new delegation hands
 * the delegate the delegator's authority, a new allow rule grants its
 * subject, a new deny rule only restricts — unless it broadly restricts
 * a checker capability, which can lock checking itself out. The import
 * only adds, so one already held is neutral and one the file does not
 * mention is left standing, never a removal. A code held by different
 * content, or an action nobody performs, cannot be proven restrictive
 * and waits.
 */

type Delegation = NonNullable<ConfigSnapshot['delegations']>[number];
type AccessRule = NonNullable<ConfigSnapshot['accessRules']>[number];
type Account = ConfigSnapshot['accounts'][number] & {
  readonly department?: { readonly siteCode: string; readonly nameEn: string } | null;
};

const isRecord = (v: unknown): v is { [key: string]: unknown } =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const deptOk = (v: unknown): boolean =>
  v === null || (isRecord(v) && typeof v.siteCode === 'string' && typeof v.nameEn === 'string');
const optString = (v: unknown): boolean => v === null || typeof v === 'string';

/** Reads the delegation section, or false when the shape cannot be trusted. */
export function delegationsReadable(value: unknown): boolean {
  if (value === undefined) return true;
  if (!Array.isArray(value)) return false;
  return value.every((d) => isRecord(d) &&
    typeof d.delegatorEmail === 'string' && typeof d.delegateEmail === 'string' &&
    typeof d.startsAt === 'string' && typeof d.endsAt === 'string' &&
    (d.typeCodes === null || isStrings(d.typeCodes)));
}

/** Reads the manual-rule section, or false when the shape cannot be trusted. */
export function accessRulesReadable(value: unknown): boolean {
  if (value === undefined) return true;
  if (!Array.isArray(value)) return false;
  return value.every((r) => isRecord(r) &&
    typeof r.code === 'string' && typeof r.action === 'string' &&
    (r.effect === 'allow' || r.effect === 'deny') &&
    typeof r.hardDeny === 'boolean' && typeof r.priority === 'number' &&
    optString(r.expiresAt) && optString(r.note) &&
    isRecord(r.subject) && typeof r.subject.kind === 'string' &&
    optString(r.subject.email) && optString(r.subject.roleCode) &&
    deptOk(r.subject.department) && optString(r.subject.siteCode) &&
    isRecord(r.resource) && typeof r.resource.kind === 'string' &&
    optString(r.resource.siteCode) && deptOk(r.resource.department) &&
    optString(r.resource.typeCode) && optString(r.resource.cycleCode) &&
    (r.resource.stepNo === null || typeof r.resource.stepNo === 'number') &&
    optString(r.resource.name) && optString(r.resource.counterpartSiteCode));
}

const delegationKey = (d: Delegation): string =>
  `${d.delegatorEmail.toLowerCase()}>${d.delegateEmail.toLowerCase()} ${d.startsAt}..${d.endsAt}` +
  `${d.typeCodes ? ` [${[...d.typeCodes].sort().join(',')}]` : ''}`;

export function addDelegationDiff(
  d: DiffBuilder, maker: MakerContext,
  before: readonly Delegation[] | undefined, after: readonly Delegation[] | undefined,
): void {
  if (!after) return;
  const held = new Set((before ?? []).map(delegationKey));
  for (const delegation of after) {
    if (held.has(delegationKey(delegation))) continue;
    // One that has already ended grants nothing; the import skips it.
    if (Date.parse(delegation.endsAt) <= Date.now()) continue;
    d.add(`account:${delegation.delegateEmail.toLowerCase()}.delegations`, null, delegation,
      'expansion', 'config-import:delegation-added');
    if (maker.makerEmail && delegation.delegateEmail.toLowerCase() === maker.makerEmail.toLowerCase()) {
      d.selfBenefit = true;
    }
  }
}

const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(Object.entries(v as { [key: string]: unknown })
        .sort(([a], [b]) => a.localeCompare(b)));
    }
    return v;
  });

/** Does this rule's subject cover the maker personally, through any group they are in? */
function coversMaker(rule: AccessRule, maker: MakerContext, accounts: readonly Account[]): boolean {
  const s = rule.subject;
  switch (s.kind) {
    case 'everyone': return true;
    case 'person':
      return !!s.email && !!maker.makerEmail && s.email.toLowerCase() === maker.makerEmail.toLowerCase();
    case 'role':
      return !!s.roleCode && (maker.makerRoles ?? []).includes(s.roleCode);
    case 'factory':
    case 'department': {
      const mine = accounts.find((a) => maker.makerEmail &&
        a.email.toLowerCase() === maker.makerEmail.toLowerCase());
      if (!mine) return false;
      return s.kind === 'factory'
        ? !!s.siteCode && mine.siteCodes.includes(s.siteCode)
        : !!s.department && !!mine.department &&
          mine.department.siteCode === s.department.siteCode &&
          mine.department.nameEn === s.department.nameEn;
    }
    default: return false;
  }
}

export function addAccessRuleDiff(
  d: DiffBuilder, maker: MakerContext, accounts: readonly Account[],
  before: readonly AccessRule[] | undefined, after: readonly AccessRule[] | undefined,
): void {
  if (!after) return;
  const held = new Map((before ?? []).map((r) => [r.code, r]));
  for (const rule of after) {
    const existing = held.get(rule.code);
    if (existing) {
      if (canonical(existing) !== canonical(rule)) {
        d.add(`accessRule:${rule.code}`, existing, rule, 'unknown', 'config-import:access-rule-code-held');
        if (rule.effect === 'allow' && coversMaker(rule, maker, accounts)) d.selfBenefit = true;
      }
      continue;
    }
    // One that has already expired decides nothing; the import skips it.
    if (rule.expiresAt && Date.parse(rule.expiresAt) <= Date.now()) continue;
    const s = rule.subject;
    const at = s.kind === 'person' && s.email
      ? `account:${s.email.toLowerCase()}.accessRules`
      : s.kind === 'role' && s.roleCode
        ? `role:${s.roleCode}.accessRules`
        : `accessRule:${rule.code}`;
    if (rule.action !== '*' && !isKnownAction(rule.action)) {
      d.add(at, null, rule, 'unknown', `config-import:unknown-action:${rule.action}`);
    } else if (rule.effect === 'allow') {
      d.add(at, null, rule, 'expansion', `config-import:access-rule-allow-added:${rule.action}`);
    } else {
      d.add(at, null, rule, 'restrictive', `config-import:access-rule-deny-added:${rule.action}`);
      // A broad deny on a checker capability can leave nobody able to
      // check the next change, whatever else it restricts.
      const checkerAction = rule.action === '*' || CHECKER_CAPABILITIES.includes(rule.action);
      if (checkerAction && s.kind !== 'person') d.lockoutRisk = true;
      if (rule.hardDeny && s.kind === 'everyone' && rule.resource.kind === 'global') d.lockoutRisk = true;
    }
    if (rule.effect === 'allow' && coversMaker(rule, maker, accounts)) d.selfBenefit = true;
  }
}

type Department = NonNullable<ConfigSnapshot['departments']>[number];

/** Reads the department section, or false when the shape cannot be trusted. */
export function departmentsReadable(value: unknown): boolean {
  if (value === undefined) return true;
  if (!Array.isArray(value)) return false;
  return value.every((x) => isRecord(x) &&
    typeof x.siteCode === 'string' && typeof x.nameEn === 'string' &&
    (x.managerEmail === undefined || x.managerEmail === null || typeof x.managerEmail === 'string'));
}

/**
 * A department's manager holds its papers' department-manager stages
 * and sees what the department holds, so naming one where none stood
 * widens that person, swapping one for another is neither provably
 * wider nor narrower, and clearing the assignment only restricts.
 * A department the file does not mention, or carries without the
 * manager field (an older file), is left standing.
 */
export function addDepartmentManagerDiff(
  d: DiffBuilder, maker: MakerContext,
  before: readonly Department[] | undefined, after: readonly Department[] | undefined,
): void {
  if (!after) return;
  const held = new Map((before ?? []).map((x) => [`${x.siteCode}/${x.nameEn}`, x.managerEmail ?? null]));
  for (const department of after) {
    if (department.managerEmail === undefined) continue;
    const key = `${department.siteCode}/${department.nameEn}`;
    const standing = held.get(key) ?? null;
    const next = department.managerEmail?.toLowerCase() ?? null;
    if ((standing?.toLowerCase() ?? null) === next) continue;
    const direction = next === null ? 'restrictive' : standing === null ? 'expansion' : 'unknown';
    const reason = next === null
      ? 'config-import:department-manager-removed'
      : standing === null
        ? 'config-import:department-manager-added'
        : 'config-import:department-manager-changed';
    d.add(`department:${key}.manager`, standing, next, direction, reason);
    if (next && maker.makerEmail && next === maker.makerEmail.toLowerCase()) d.selfBenefit = true;
  }
}
