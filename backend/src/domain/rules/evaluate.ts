import type { Condition, PaperFacts } from './condition.js';
import { conditionHolds } from './condition.js';
import {
  actionMatches,
  compareRules,
  isLive,
  resourceMatches,
  subjectMatches,
  type ResourceKind,
  type ResourceRequest,
  type Rule,
  type RuleEffect,
  type RulePrincipal,
  type SubjectKind,
} from './rule.js';

/** One thing someone is trying to do, to what, on what paper, at what moment. */
export interface AccessRequest {
  readonly action: string;
  readonly resource?: ResourceRequest;
  /** The paper the action is about, when there is one. Its values are what a condition reads. */
  readonly paper?: PaperFacts | null;
  /** ISO instant the decision is made at. An expired rule is not applied. */
  readonly now: string;
}

export type DecisionReason = 'rule' | 'no-matching-rule' | 'hard-deny';

export interface RuleHit {
  readonly rule: Rule;
  /** True for the rule that decided the outcome. */
  readonly decided: boolean;
}

export interface AccessDecision {
  readonly allowed: boolean;
  readonly reason: DecisionReason;
  /** The rule that decided. Null when nothing matched and the answer is the default refusal. */
  readonly decidedBy: Rule | null;
  /** Every rule that matched, most specific first, with the deciding one marked. */
  readonly hits: readonly RuleHit[];
  /** Rules that were about this request but had expired by the evaluation instant. */
  readonly expired: readonly Rule[];
}

const NO_RESOURCE: ResourceRequest = {};

/**
 * Evaluate one request against the rules that could apply to this person.
 * A hard deny is checked first and wins over everything, including a rule on the person.
 * Otherwise the rules are read in the one documented order (see compareRules) and the first decides.
 * No matching rule means no: nothing gets through without a rule.
 */
export function evaluateRules(
  person: RulePrincipal,
  request: AccessRequest,
  rules: readonly Rule[],
): AccessDecision {
  const resource = request.resource ?? NO_RESOURCE;
  const matched: Rule[] = [];
  const expired: Rule[] = [];
  for (const rule of rules) {
    if (!actionMatches(rule, request.action)) continue;
    if (!subjectMatches(rule.subject, person)) continue;
    if (!resourceMatches(rule.resource, resource, person)) continue;
    if (!isLive(rule, request.now)) {
      expired.push(rule);
      continue;
    }
    if (rule.condition && !conditionHolds(rule.condition, { person, paper: request.paper ?? null, now: request.now })) continue;
    matched.push(rule);
  }
  const hard = matched.filter((r) => r.hardDeny).sort(compareRules);
  const rest = matched.filter((r) => !r.hardDeny).sort(compareRules);
  const decider = hard[0] ?? rest[0] ?? null;
  return {
    allowed: hard.length === 0 && decider?.effect === 'allow',
    reason: hard.length > 0 ? 'hard-deny' : decider ? 'rule' : 'no-matching-rule',
    decidedBy: decider,
    hits: [...hard, ...rest].map((rule) => ({ rule, decided: rule === decider })),
    expired: expired.sort(compareRules),
  };
}

/** One line of the why panel: the rule as it applied, in the order it applied. */
export interface RuleExplanation {
  readonly code: string;
  readonly effect: RuleEffect;
  readonly subjectKind: SubjectKind;
  readonly subjectUserId: string | null;
  readonly subjectRoleCode: string | null;
  readonly action: string;
  readonly resourceKind: ResourceKind;
  readonly condition: Condition | null;
  readonly expiresAt: string | null;
  readonly origin: 'generated' | 'manual';
  readonly note: string | null;
  readonly decided: boolean;
  /** True when this rule is a hard deny: nothing can be allowed around it. */
  readonly hardDeny: boolean;
}

/**
 * The rules that applied, in order, for the screen that has to answer "why".
 * The codes, kinds and conditions are returned as data; the words are the screen's translation
 * files, so the panel reads the same in English and in Arabic.
 */
export function explainDecision(decision: AccessDecision): readonly RuleExplanation[] {
  return decision.hits.map((hit) => ({
    code: hit.rule.code,
    effect: hit.rule.effect,
    subjectKind: hit.rule.subject.kind,
    subjectUserId: hit.rule.subject.userId,
    subjectRoleCode: hit.rule.subject.roleCode,
    action: hit.rule.action,
    resourceKind: hit.rule.resource.kind,
    condition: hit.rule.condition,
    expiresAt: hit.rule.expiresAt,
    origin: hit.rule.origin,
    note: hit.rule.note,
    decided: hit.decided,
    hardDeny: hit.rule.hardDeny,
  }));
}

/** The reason the person was refused: the rule that refused them, or that no rule allowed it. */
export function refusalOf(decision: AccessDecision): { reason: DecisionReason; ruleCode: string | null } {
  return { reason: decision.reason, ruleCode: decision.decidedBy?.code ?? null };
}
