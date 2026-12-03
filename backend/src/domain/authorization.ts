import { can } from './capabilities.js';
import { ROLE, SITE_WIDE_VIEW_ROLES, type RoleCode } from './roles.js';

export interface Principal {
  readonly id: string;
  readonly roles: readonly RoleCode[];
  readonly siteIds: readonly string[];
  readonly departmentId: string | null;
  readonly managedDepartmentIds: readonly string[];
  /** Per-user allow/deny on top of position roles (see capabilities.ts). */
  readonly capabilityOverrides?: Readonly<Record<string, 'allow' | 'deny'>>;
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
  return can(p, 'visibility.otherFactories') || p.siteIds.includes(siteId);
}

export function canCreateType(p: Principal, creatorRoles: readonly string[]): boolean {
  return p.roles.some((r) => creatorRoles.includes(r));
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

export type ViewScope =
  | { kind: 'own' }
  | { kind: 'department'; departmentIds: readonly string[] }
  | { kind: 'site'; siteIds: readonly string[] | 'all' };

/** Union of the visibility granted by each of the principal's roles (spec 2.3). */
export function viewScopes(p: Principal): ViewScope[] {
  const scopes: ViewScope[] = [{ kind: 'own' }];
  if (hasRole(p, ROLE.DEPT_MANAGER) && p.managedDepartmentIds.length > 0) {
    scopes.push({ kind: 'department', departmentIds: p.managedDepartmentIds });
  }
  if (hasRole(p, ROLE.FACTORY_MANAGER) || hasAnyRole(p, SITE_WIDE_VIEW_ROLES) || can(p, 'visibility.otherFactories')) {
    scopes.push({ kind: 'site', siteIds: can(p, 'visibility.otherFactories') ? 'all' : p.siteIds });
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
