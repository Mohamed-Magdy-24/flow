import { can } from './capabilities.js';
import type { PaperGrant } from './paper-permissions.js';
import { ROLE, SITE_WIDE_VIEW_ROLES, type RoleCode } from './roles.js';

export interface CapabilityOverride {
  readonly key: string;
  readonly effect: 'allow' | 'deny';
  /** Factory the override is limited to; null means it applies everywhere. */
  readonly siteId: string | null;
  /** Department the override is limited to (departments.* capabilities); null/undefined means not department-scoped. */
  readonly departmentId?: string | null;
}

export interface Principal {
  readonly id: string;
  readonly roles: readonly RoleCode[];
  readonly siteIds: readonly string[];
  readonly departmentId: string | null;
  readonly managedDepartmentIds: readonly string[];
  /** Per-user allow/deny on top of position roles (see capabilities.ts). */
  readonly capabilityOverrides?: readonly CapabilityOverride[];
  /** The paper rights the account holds, per factory and per route between factories (see paper-permissions.ts). */
  readonly paperPermissions?: readonly PaperGrant[];
  /** True after an administrator's reset: only the profile and the password change are allowed until it is cleared. */
  readonly mustChangePassword?: boolean;
}

export interface StepContext {
  readonly creatorId: string;
  readonly siteId: string;
  readonly departmentManagerId: string | null;
  readonly priorApproverIds: readonly string[];
}

export const hasRole = (p: Principal, role: RoleCode): boolean => p.roles.includes(role);

export const hasAnyRole = (p: Principal, roles: readonly RoleCode[]): boolean => roles.some((r) => hasRole(p, r));

export function hasSiteAccess(p: Principal, siteId: string): boolean {
  return can(p, 'visibility.otherFactories', siteId) || p.siteIds.includes(siteId);
}

export function canCreateType(p: Principal, creatorRoles: readonly string[]): boolean {
  // The normal-user role never creates on its own: a new account starts with zero access and
  // every creation right comes from an approver's explicit type grant (or a higher role).
  return p.roles.some((r) => r !== ROLE.STANDARD_USER && creatorRoles.includes(r));
}

/**
 * Who may act on a step (spec 2.3, 4.1). Segregation of duties: not the creator,
 * and nobody who already approved the same document at another stage.
 */
export function canActOnStep(
  p: Principal,
  step: { roleCode: RoleCode; resolver: string },
  ctx: StepContext,
): boolean {
  if (p.id === ctx.creatorId) return false;
  if (ctx.priorApproverIds.includes(p.id)) return false;
  if (!hasRole(p, step.roleCode)) return false;
  if (step.resolver === 'creator_department_manager') return ctx.departmentManagerId === p.id;
  return hasSiteAccess(p, ctx.siteId);
}

export function canRelay(p: Principal, siteId: string): boolean {
  return hasRole(p, ROLE.ACCOUNTS_ADMIN) && hasSiteAccess(p, siteId);
}

/**
 * Absent-manager delegation (spec 4.6): a delegate acts with the delegator's
 * authority while the delegation is active. Returns the delegator id the
 * principal acts for, or null when no delegation covers this step. The
 * delegate never acts on a document they created, and the segregation-of-duties
 * exclusions apply to both names.
 */
export function canActOnBehalf(
  p: Principal,
  delegators: readonly Principal[],
  step: { roleCode: RoleCode; resolver: string },
  ctx: StepContext,
): string | null {
  if (p.id === ctx.creatorId) return null;
  if (ctx.priorApproverIds.includes(p.id)) return null;
  for (const d of delegators) {
    if (d.id === ctx.creatorId) continue;
    if (canActOnStep(d, step, ctx)) return d.id;
  }
  return null;
}

/**
 * The factories whose documents the principal may see: 'all' when they hold
 * visibility.otherFactories outright, otherwise their own factories plus any
 * factory a scoped allow override names.
 */
export function visibleSiteIds(p: Principal): readonly string[] | 'all' {
  if (can(p, 'visibility.otherFactories')) return 'all';
  const extra = (p.capabilityOverrides ?? [])
    .filter((o) => o.key === 'visibility.otherFactories' && o.effect === 'allow' && o.siteId !== null)
    .map((o) => o.siteId as string);
  return [...new Set([...p.siteIds, ...extra])];
}

/** Departments the account may see: managed ones (unless departments.viewOwn is denied), plus department-scoped grants. */
export function visibleDepartmentIds(p: Principal): readonly string[] {
  const own = can(p, 'departments.viewOwn') ? p.managedDepartmentIds : [];
  const granted = (p.capabilityOverrides ?? [])
    .filter((o) => o.key === 'departments.viewSpecific' && o.effect === 'allow' && o.departmentId)
    .map((o) => o.departmentId as string);
  const denied = new Set((p.capabilityOverrides ?? [])
    .filter((o) => o.key === 'departments.viewSpecific' && o.effect === 'deny' && o.departmentId)
    .map((o) => o.departmentId as string));
  return [...new Set([...own, ...granted])].filter((d) => !denied.has(d));
}

/** Whether a departments.viewAll grant opens one factory for this account. */
export function hasAllDepartments(p: Principal, siteId: string): boolean {
  return can(p, 'departments.viewAll', siteId);
}

export type ViewScope =
  | { kind: 'own' }
  | { kind: 'department'; departmentIds: readonly string[] }
  | { kind: 'site'; siteIds: readonly string[] | 'all' };

/** Union of the visibility granted by each of the principal's roles (spec 2.3). */
export function viewScopes(p: Principal): ViewScope[] {
  const scopes: ViewScope[] = [{ kind: 'own' }];
  const deptIds = hasRole(p, ROLE.DEPT_MANAGER) || (p.capabilityOverrides ?? []).some((o) => o.key === 'departments.viewSpecific')
    ? visibleDepartmentIds(p)
    : [];
  if (deptIds.length > 0) scopes.push({ kind: 'department', departmentIds: deptIds });
  for (const siteId of p.siteIds) {
    if (hasAllDepartments(p, siteId)) scopes.push({ kind: 'site', siteIds: [siteId] });
  }
  const globalVis = can(p, 'visibility.otherFactories');
  const siteWide = hasRole(p, ROLE.FACTORY_MANAGER) || hasAnyRole(p, SITE_WIDE_VIEW_ROLES);
  const vis = visibleSiteIds(p);
  if (globalVis) {
    scopes.push({ kind: 'site', siteIds: 'all' });
  } else if (siteWide) {
    // Site-wide roles see every document of the factories they can access: their own,
    // plus any factory a scoped visibility allow names.
    scopes.push({ kind: 'site', siteIds: vis === 'all' ? 'all' : vis });
  } else if (vis !== 'all' && vis.some((s) => !p.siteIds.includes(s))) {
    // A scoped visibility allow opens exactly those factories, nothing else.
    scopes.push({ kind: 'site', siteIds: vis.filter((s) => !p.siteIds.includes(s)) });
  }
  return scopes;
}

export interface ViewContext {
  readonly creatorId: string;
  readonly siteId: string;
  readonly departmentId: string | null;
  readonly status: string;
}

export function canView(p: Principal, doc: ViewContext): boolean {
  if (doc.creatorId === p.id) return true;
  if (doc.status === 'DRAFT') return false;
  return viewScopes(p).some((scope) => {
    if (scope.kind === 'department') return doc.departmentId !== null && scope.departmentIds.includes(doc.departmentId);
    if (scope.kind === 'site') return scope.siteIds === 'all' || scope.siteIds.includes(doc.siteId);
    return false;
  });
}
