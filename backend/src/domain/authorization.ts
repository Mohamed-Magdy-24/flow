import { DocumentStatus } from './document-state.js';
import { can, stageDecision, capabilityDecision } from './capabilities.js';
import { deniedSiteIds, scopeIds, siteDecision, siteScope } from './site-scope.js';
export * from './site-scope.js';
import type { Rule } from './rules/rule.js';
import { ROLE, type PrincipalRoleFlags, type RoleCode } from './roles.js';
export interface Principal {
  readonly id: string;
  readonly roles: readonly RoleCode[];
  /**
   * The catalogue flags of the roles this account holds, folded together when the principal is
   * read (migration 091): all-factories reach, site-wide view, top approver. Checks that mean
   * "any role with this property" read these instead of naming roles.
   */
  readonly roleFlags?: PrincipalRoleFlags;
  readonly siteIds: readonly string[];
  readonly departmentId: string | null;
  readonly managedDepartmentIds: readonly string[];
  /**
   * Every live rule that is about this account: on the person, on a role they hold, on their
   * department, on a factory they are in, or on everyone. Read once per request and the only input
   * to a permission decision.
   */
  readonly rules: readonly Rule[];
  /** True after an administrator's reset: only the profile and the password change are allowed until it is cleared. */
  readonly mustChangePassword?: boolean;
}
export interface StepContext {
  readonly creatorId: string;
  readonly siteId: string;
  readonly departmentManagerId: string | null;
  readonly priorApproverIds: readonly string[];
  /** The person the open stage was handed to, if it was handed to anyone: then it is theirs alone. */
  readonly assigneeId?: string | null;
  /** The paper itself, so a rule about its type or its amount can decide the stage. */
  readonly paper: {
    readonly id: string;
    readonly documentTypeId: string;
    readonly departmentId: string | null;
    readonly status: string;
    readonly amount: number | null;
    readonly stepNo: number | null;
  };
}
export const hasRole = (p: Principal, role: RoleCode): boolean => p.roles.includes(role);
export const hasAnyRole = (p: Principal, roles: readonly RoleCode[]): boolean => roles.some((r) => hasRole(p, r));
/**
 * A factory is in reach when the rules about reaching factories allow it:
 * assignment (factory.access) or seeing other factories
 * (visibility.otherFactories), evaluated together so a deny that wins in the
 * documented order removes the reach — including a factory-scoped deny on an
 * assigned factory, and a hard deny anywhere. See siteDecision.
 */
export function hasSiteAccess(p: Principal, siteId: string): boolean {
  return siteDecision(p, siteId).allowed;
}
/**
 * Who may act on a step (spec 2.3, 4.1). Segregation of duties: not the creator,
 * and nobody who already approved the same document at another stage.
 */
export type StageAuthorityStep = { id?: string | null; stepNo?: number; roleCode: string | null; resolver: string; assigneeUserId?: string | null; actionKind?: string };
const approvalFacts = (ctx: StepContext) => ({ ...ctx.paper, siteId: ctx.siteId, creatorId: ctx.creatorId });
/** The account-level gate and segregation apply to direct and delegated decisions alike. */
function mayDecide(p: Principal, ctx: StepContext, ignoreCreator = false): boolean {
  return !p.mustChangePassword && (ignoreCreator || p.id !== ctx.creatorId) && !ctx.priorApproverIds.includes(p.id)
    && can(p, 'documents.approve', ctx.siteId, approvalFacts(ctx));
}
export function canActOnStep(p: Principal, step: StageAuthorityStep, ctx: StepContext): boolean {
  return stepAuthorityDecision(p, step, ctx).allowed;
}
/** Diagnostic only: is the paper's creator otherwise the stage holder? Never grants a decision. */
export function creatorWouldHoldStep(p: Principal, step: StageAuthorityStep, ctx: StepContext): boolean {
  return p.id === ctx.creatorId && stepAuthorityDecision(p, step, ctx, true).allowed;
}

/** The decision and its denying rule, if any, come from the same evaluation. */
export function stepAuthorityDecision(p: Principal, step: StageAuthorityStep, ctx: StepContext, ignoreCreator = false): { allowed: boolean; deniedBy?: Rule } {
  // A subflow stage is decided by its linked paper. No role, rule or delegation opens it to a
  // person, or the waiting paper could be moved past a paper that has not finished.
  if (step.actionKind === 'subflow') return { allowed: false };
  if (p.mustChangePassword || (!ignoreCreator && p.id === ctx.creatorId) || ctx.priorApproverIds.includes(p.id)
      || (ctx.assigneeId && ctx.assigneeId !== p.id)) return { allowed: false };
  const general = capabilityDecision(p, 'documents.approve', ctx.siteId, undefined, approvalFacts(ctx));
  if (!general.allowed) return { allowed: false, ...(general.decidedBy ? { deniedBy: general.decidedBy } : {}) };
  // A stage the cycle gives to one named employee is theirs alone: no role, rule
  // or resolver opens it to anybody else (a delegate still acts for them, through
  // canActOnBehalf, which asks this same question of the named holder).
  if (step.assigneeUserId) {
    return { allowed: p.id === step.assigneeUserId && hasSiteAccess(p, ctx.siteId) };
  }
  if (step.id) {
    const decision = stageDecision(p, 'documents.approve', step.id, approvalFacts(ctx));
    const rule = decision.decidedBy;
    if (!decision.allowed) return { allowed: false, ...(rule ? { deniedBy: rule } : {}) };
    if (!rule || !['step', 'documentType', 'paper'].includes(rule.resource.kind)) return { allowed: false };
    if (rule.resource.kind === 'step' && rule.subject.kind === 'person' && rule.subject.userId === p.id) {
      return { allowed: hasSiteAccess(p, ctx.siteId) };
    }
  } else if (!p.roles.some((role) => role === step.roleCode)) return { allowed: false };
  return { allowed: step.resolver === 'creator_department_manager' ? ctx.departmentManagerId === p.id : hasSiteAccess(p, ctx.siteId) };
}

export function canRelay(p: Principal, siteId: string): boolean {
  return can(p, 'documents.relay', siteId) && hasSiteAccess(p, siteId);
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
  step: StageAuthorityStep,
  ctx: StepContext,
): string | null {
  if (!mayDecide(p, ctx)) return null;
  for (const d of delegators) {
    if (d.id === ctx.creatorId) continue;
    // Transferred to the delegate by name (#13): judge the delegator as the assignee.
    const seat = ctx.assigneeId === p.id ? { ...ctx, assigneeId: d.id } : ctx;
    if (canActOnStep(d, step, seat)) return d.id;
  }
  return null;
}

/** Departments the account may see: managed ones (unless departments.viewOwn is denied), plus department-scoped grants. */
export function visibleDepartmentIds(p: Principal): readonly string[] {
  const own = can(p, 'departments.viewOwn') ? p.managedDepartmentIds : [];
  const departmentRules = p.rules.filter((r) => r.subject.kind === 'person' && r.action === 'departments.viewSpecific' && r.resource.kind === 'department' && r.resource.departmentId !== null);
  const granted = departmentRules.filter((r) => r.effect === 'allow').map((r) => r.resource.departmentId as string);
  const denied = new Set(departmentRules.filter((r) => r.effect === 'deny').map((r) => r.resource.departmentId as string));
  return [...new Set([...own, ...granted])].filter((d) => !denied.has(d));
}

/** Whether a departments.viewAll grant opens one factory for this account. */
export function hasAllDepartments(p: Principal, siteId: string): boolean {
  return can(p, 'departments.viewAll', siteId);
}

export type ViewScope =
  | { kind: 'own' }
  | { kind: 'department'; departmentIds: readonly string[] }
  | { kind: 'site'; siteIds: readonly string[] | 'all'; excludedSiteIds?: readonly string[] };

/** Union of the visibility granted by each of the principal's roles (spec 2.3). */
export function viewScopes(p: Principal): ViewScope[] {
  const scopes: ViewScope[] = [{ kind: 'own' }];
  const denied = deniedSiteIds(p);
  const deptIds = hasRole(p, ROLE.DEPT_MANAGER) || p.rules.some((r) => r.action === 'departments.viewSpecific')
    ? visibleDepartmentIds(p)
    : [];
  if (deptIds.length > 0) scopes.push({ kind: 'department', departmentIds: deptIds });
  for (const siteId of p.siteIds) {
    if (!denied.includes(siteId) && hasAllDepartments(p, siteId)) scopes.push({ kind: 'site', siteIds: [siteId] });
  }
  const siteWide = p.roleFlags?.siteWideView === true;
  const vis = siteScope(p);
  if (vis.kind === 'all') {
    scopes.push({ kind: 'site', siteIds: 'all' });
  } else if (vis.kind === 'allExcept') {
    // A global allow with a factory-scoped deny: every factory but the denied ones.
    scopes.push({ kind: 'site', siteIds: 'all', excludedSiteIds: vis.excludedIds });
  } else if (siteWide) {
    // Site-wide roles see every document of the factories they can access: their own,
    // plus any factory a scoped reach allow names, minus any a deny removes.
    scopes.push({ kind: 'site', siteIds: scopeIds(vis) });
  } else if (scopeIds(vis).some((s) => !p.siteIds.includes(s))) {
    // A scoped reach allow opens exactly those factories, nothing else.
    scopes.push({ kind: 'site', siteIds: scopeIds(vis).filter((s) => !p.siteIds.includes(s)) });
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
  if (doc.status === DocumentStatus.Draft) return false;
  // A factory a deny decides against the account stays closed even when a
  // department or site-wide scope would otherwise reach the paper.
  if (deniedSiteIds(p).includes(doc.siteId)) return false;
  return viewScopes(p).some((scope) => {
    if (scope.kind === 'department') return doc.departmentId !== null && scope.departmentIds.includes(doc.departmentId);
    if (scope.kind === 'site') {
      return scope.siteIds === 'all'
        ? !(scope.excludedSiteIds ?? []).includes(doc.siteId)
        : scope.siteIds.includes(doc.siteId);
    }
    return false;
  });
}
