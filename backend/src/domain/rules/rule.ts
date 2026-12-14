import type { Condition } from './condition.js';
import { conditionTerms } from './condition.js';

/**
 * A rule is (subject, action, resource, condition, effect): who it is about, what they may do,
 * what they may do it to, when it applies, and whether it allows or refuses.
 *
 * Nothing gets through without a rule. The evaluator answers "no" when no rule allows the action,
 * and it names the rule that decided when one does.
 */
export type SubjectKind = 'person' | 'role' | 'department' | 'factory' | 'everyone';

export type ResourceKind =
  | 'global'
  | 'factory'
  | 'ownFactories'
  | 'department'
  | 'ownDepartment'
  | 'documentType'
  | 'step'
  | 'paper'
  | 'field'
  | 'report'
  | 'screen'
  | 'route';

export type RuleEffect = 'allow' | 'deny';

/** The person a rule is being evaluated for. A Principal satisfies this shape. */
export interface RulePrincipal {
  readonly id: string;
  readonly roles: readonly string[];
  readonly siteIds: readonly string[];
  readonly departmentId: string | null;
}

export interface RuleSubject {
  readonly kind: SubjectKind;
  readonly userId: string | null;
  readonly roleCode: string | null;
  readonly siteId: string | null;
  readonly departmentId: string | null;
}

export interface RuleResource {
  readonly kind: ResourceKind;
  readonly siteId: string | null;
  readonly departmentId: string | null;
  readonly documentTypeId: string | null;
  /** The approval stage a rule is about, when the resource is a stage of a cycle. */
  readonly stepId: string | null;
  readonly paperId: string | null;
  /** The field key, the report key or the screen key, when the resource is one of those. */
  readonly name: string | null;
  /** The factory a paper is sent to, when the resource is a route between factories. */
  readonly counterpartSiteId: string | null;
}

export interface Rule {
  readonly id: string;
  /** Stable identity: the same rule keeps the same code across regenerations, so a why panel can cite it. */
  readonly code: string;
  readonly subject: RuleSubject;
  readonly action: string;
  readonly resource: RuleResource;
  readonly condition: Condition | null;
  readonly effect: RuleEffect;
  /**
   * A hard deny cannot be overridden at any level: it is checked before the order below, and no
   * person rule can buy around it. Used for the few things that must never be allowed.
   */
  readonly hardDeny: boolean;
  /** Lower runs first among rules that are otherwise equal. Never the only thing that decides. */
  readonly priority: number;
  /** ISO timestamp. A rule stops applying at this instant; null means it does not expire. */
  readonly expiresAt: string | null;
  /** 'generated' rules are written from the access screens by the database; 'manual' rules are written on the rules screen. */
  readonly origin: 'generated' | 'manual';
  readonly note: string | null;
}

/**
 * How specific a subject is. A rule on a person beats a rule on a role, a role beats a department,
 * a department beats a factory, and a factory beats a rule on everyone.
 */
export const SUBJECT_RANK: Readonly<Record<SubjectKind, number>> = {
  person: 5,
  role: 4,
  department: 3,
  factory: 2,
  everyone: 1,
};

/**
 * How narrow a resource is. A rule about one stage of a cycle beats a rule about one field, which
 * beats a rule about one paper, which beats a rule about a document type, which beats a rule about a route, a department or a factory, which beats a
 * rule that names no resource at all.
 */
export const RESOURCE_NARROWNESS: Readonly<Record<ResourceKind, number>> = {
  step: 10,
  field: 9,
  paper: 8,
  documentType: 7,
  route: 6,
  department: 5,
  ownDepartment: 5,
  factory: 4,
  ownFactories: 4,
  report: 3,
  screen: 3,
  global: 1,
};

/**
 * The one order every evaluation uses. Compared in this sequence; the first difference decides.
 *
 * 1. Subject: person, then role, then department, then factory, then everyone.
 * 2. Condition: a rule with a condition beats one without, and more conditions beat fewer.
 * 3. Resource: the narrower resource wins (see RESOURCE_NARROWNESS).
 * 4. Action: a rule naming the action beats a rule naming every action.
 * 5. Effect: at equal specificity a deny beats an allow.
 * 6. Priority, then code: so two rules that are otherwise equal always resolve the same way.
 */
export function compareRules(a: Rule, b: Rule): number {
  const bySubject = SUBJECT_RANK[b.subject.kind] - SUBJECT_RANK[a.subject.kind];
  if (bySubject !== 0) return bySubject;
  const byCondition = conditionTerms(b.condition) - conditionTerms(a.condition);
  if (byCondition !== 0) return byCondition;
  const byResource = RESOURCE_NARROWNESS[b.resource.kind] - RESOURCE_NARROWNESS[a.resource.kind];
  if (byResource !== 0) return byResource;
  const byAction = Number(a.action === '*') - Number(b.action === '*');
  if (byAction !== 0) return byAction;
  const byEffect = Number(b.effect === 'deny') - Number(a.effect === 'deny');
  if (byEffect !== 0) return byEffect;
  if (a.priority !== b.priority) return a.priority - b.priority;
  return a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
}

/** Is this rule about this person? */
export function subjectMatches(subject: RuleSubject, person: RulePrincipal): boolean {
  switch (subject.kind) {
    case 'everyone':
      return true;
    case 'person':
      return subject.userId === person.id;
    case 'role':
      return subject.roleCode !== null && person.roles.includes(subject.roleCode);
    case 'department':
      return subject.departmentId !== null && person.departmentId === subject.departmentId;
    case 'factory':
      return subject.siteId !== null && person.siteIds.includes(subject.siteId);
  }
}

/** What an action is being attempted on. Every field is optional: a screen asking "may I configure" names no paper. */
export interface ResourceRequest {
  readonly siteId?: string | null;
  readonly departmentId?: string | null;
  readonly documentTypeId?: string | null;
  readonly stepId?: string | null;
  readonly paperId?: string | null;
  /** The field key, report key or screen key the action is about. */
  readonly name?: string | null;
  readonly counterpartSiteId?: string | null;
}

/**
 * Does this rule's resource cover what the action is attempted on?
 * A rule that names no resource covers every resource. A rule that names a factory, a department,
 * a document type, a paper, a field or a route covers only that one, and never an unnamed request.
 */
export function resourceMatches(resource: RuleResource, request: ResourceRequest, person: RulePrincipal): boolean {
  const siteId = request.siteId ?? null;
  const departmentId = request.departmentId ?? null;
  switch (resource.kind) {
    case 'global':
      return true;
    case 'factory':
      return siteId !== null && resource.siteId === siteId;
    case 'ownFactories':
      return siteId !== null && person.siteIds.includes(siteId);
    case 'department':
      return departmentId !== null && resource.departmentId === departmentId;
    case 'ownDepartment':
      return departmentId !== null && person.departmentId === departmentId;
    case 'documentType':
      return request.documentTypeId != null && resource.documentTypeId === request.documentTypeId;
    case 'step':
      return request.stepId != null && resource.stepId === request.stepId;
    case 'paper':
      return request.paperId != null && resource.paperId === request.paperId;
    case 'field':
    case 'report':
    case 'screen':
      return request.name != null && resource.name === request.name;
    case 'route':
      return siteId !== null && resource.siteId === siteId && (request.counterpartSiteId ?? null) === resource.counterpartSiteId;
  }
}

/** Does this rule name this action? '*' covers every action on the resource it names. */
export function actionMatches(rule: Rule, action: string): boolean {
  return rule.action === '*' || rule.action === action;
}

/** A rule stops applying at its expiry instant, not at the end of that day. */
export function isLive(rule: Rule, at: string): boolean {
  return rule.expiresAt === null || Date.parse(rule.expiresAt) > Date.parse(at);
}
