import { RESOURCE_NARROWNESS, SUBJECT_RANK } from '../rules/rule.js';
import { DiffBuilder, expiryDirection, sameJson } from './shared.js';
import { CHECKER_CAPABILITIES, type Classification, type MakerContext, type RuleSnapshot } from './types.js';

/**
 * One access rule, created, edited or deleted. An allow is a grant and a deny is a
 * restriction, so every field is read through the effect: widening an allow expands,
 * widening a deny restricts, and the mirror image holds for narrowing.
 */

const subjectId = (s: RuleSnapshot): string | null =>
  s.subject.userId ?? s.subject.roleCode ?? s.subject.siteId ?? s.subject.departmentId ?? null;

const resourceId = (s: RuleSnapshot): string | null =>
  s.resource.siteId ??
  s.resource.departmentId ??
  s.resource.documentTypeId ??
  s.resource.stepId ??
  s.resource.paperId ??
  s.resource.name ??
  null;

/** Does the subject cover the maker personally, through any group they belong to? */
function coversMaker(s: RuleSnapshot, maker: MakerContext): boolean {
  switch (s.subject.kind) {
    case 'everyone':
      return true;
    case 'person':
      return s.subject.userId === maker.makerId;
    case 'role':
      return s.subject.roleCode !== null && (maker.makerRoles ?? []).includes(s.subject.roleCode);
    case 'factory':
      return s.subject.siteId !== null && (maker.makerSiteIds ?? []).includes(s.subject.siteId);
    case 'department':
      return s.subject.departmentId !== null && s.subject.departmentId === maker.makerDepartmentId;
  }
}

/**
 * A broad change to a checker capability can leave nobody able to approve the next
 * change. It is never immediate, whatever its direction: a checker confirms at least
 * one checker survives (the service recounts after applying).
 */
function markLockout(d: DiffBuilder, s: RuleSnapshot, direction: 'expansion' | 'restrictive'): void {
  const checkerAction = s.action === '*' || CHECKER_CAPABILITIES.includes(s.action);
  if (!checkerAction) return;
  // Removing a restriction on a checker capability cannot lock anyone out; adding a
  // restriction, or removing a grant, can.
  const restrictsCheckers = (s.effect === 'deny' && direction === 'restrictive') || (s.effect === 'allow' && direction === 'restrictive');
  if (restrictsCheckers && s.subject.kind !== 'person') d.lockoutRisk = true;
  if (s.effect === 'deny' && s.hardDeny && s.subject.kind === 'everyone' && s.resource.kind === 'global') d.lockoutRisk = true;
}

function wholeRule(d: DiffBuilder, maker: MakerContext, s: RuleSnapshot, verb: 'create' | 'delete'): void {
  // Creating an allow grants; creating a deny restricts; deleting is the mirror.
  const grants = verb === 'create' ? s.effect === 'allow' : s.effect === 'deny';
  const direction = grants ? 'expansion' : 'restrictive';
  d.add('rule', verb === 'create' ? null : s, verb === 'create' ? s : null, direction, `rule:${verb}-${s.effect}`);
  if (grants && coversMaker(s, maker)) d.selfBenefit = true;
  if (grants && s.subject.kind === 'person' && s.subject.userId) d.beneficiaryUserIds.add(s.subject.userId);
  markLockout(d, s, direction);
}

export function classifyRuleChange(
  maker: MakerContext,
  before: RuleSnapshot | null,
  after: RuleSnapshot | null,
): Classification {
  const d = new DiffBuilder();
  if (!before && !after) {
    d.add('rule', null, null, 'unknown', 'rule:empty-change');
    return d.finish(maker);
  }
  if (!before) {
    wholeRule(d, maker, after!, 'create');
    return d.finish(maker);
  }
  if (!after) {
    wholeRule(d, maker, before, 'delete');
    return d.finish(maker);
  }

  const effect = after.effect;
  // Through the (new) effect: widening the rule's reach expands an allow and
  // restricts through a deny.
  const widen = effect === 'allow' ? 'expansion' : 'restrictive';
  const narrow = effect === 'allow' ? 'restrictive' : 'expansion';

  if (before.effect !== after.effect) {
    d.add('effect', before.effect, after.effect, after.effect === 'allow' ? 'expansion' : 'restrictive', `rule:effect-${before.effect}-to-${after.effect}`);
  }
  if (before.hardDeny !== after.hardDeny) {
    // A hard deny cannot be overridden: raising it restricts, lowering it expands.
    d.add('hardDeny', before.hardDeny, after.hardDeny, after.hardDeny ? 'restrictive' : 'expansion', `rule:hard-deny-${after.hardDeny ? 'on' : 'off'}`);
  }
  if (before.subject.kind !== after.subject.kind) {
    const wider = SUBJECT_RANK[after.subject.kind] < SUBJECT_RANK[before.subject.kind];
    d.add('subject', before.subject, after.subject, wider ? widen : narrow, `rule:subject-${wider ? 'widened' : 'narrowed'}`);
  } else if (subjectId(before) !== subjectId(after)) {
    // A different person/role/factory gains what the old one loses: not provably
    // restrictive, so it waits.
    d.add('subject', before.subject, after.subject, 'unknown', 'rule:subject-changed');
  }
  if (before.action !== after.action) {
    if (after.action === '*') d.add('action', before.action, after.action, widen, 'rule:action-widened');
    else if (before.action === '*') d.add('action', before.action, after.action, narrow, 'rule:action-narrowed');
    else d.add('action', before.action, after.action, 'unknown', 'rule:action-changed');
  }
  if (before.resource.kind !== after.resource.kind) {
    const wider = RESOURCE_NARROWNESS[after.resource.kind] < RESOURCE_NARROWNESS[before.resource.kind];
    d.add('resource', before.resource, after.resource, wider ? widen : narrow, `rule:resource-${wider ? 'widened' : 'narrowed'}`);
  } else if (resourceId(before) !== resourceId(after) || before.resource.counterpartSiteId !== after.resource.counterpartSiteId) {
    d.add('resource', before.resource, after.resource, 'unknown', 'rule:resource-changed');
  }
  if (!sameJson(before.condition, after.condition)) {
    if (before.condition === null) d.add('condition', null, after.condition, narrow, 'rule:condition-added');
    else if (after.condition === null) d.add('condition', before.condition, null, widen, 'rule:condition-removed');
    // Two different conditions: neither is provably a subset of the other.
    else d.add('condition', before.condition, after.condition, 'unknown', 'rule:condition-changed');
  }
  const expiry = expiryDirection(effect, before.expiresAt, after.expiresAt);
  if (expiry) d.add('expiresAt', before.expiresAt, after.expiresAt, expiry, 'rule:expiry-moved');
  if (before.priority !== after.priority) {
    // Lower runs first among otherwise-equal rules: moving up strengthens this rule.
    const stronger = after.priority < before.priority;
    d.add('priority', before.priority, after.priority, stronger ? widen : narrow, `rule:priority-${stronger ? 'raised' : 'lowered'}`);
  }
  if ((before.note ?? null) !== (after.note ?? null) && d.entries.length === 0) {
    d.add('note', before.note ?? null, after.note ?? null, 'neutral', 'rule:note-only');
  }

  const expands = d.entries.some((e) => e.direction === 'expansion' || e.direction === 'unknown');
  if (expands && effect === 'allow' && coversMaker(after, maker)) d.selfBenefit = true;
  if (expands && before.effect === 'deny' && coversMaker(before, maker)) d.selfBenefit = true;
  if (expands && after.subject.kind === 'person' && after.subject.userId) d.beneficiaryUserIds.add(after.subject.userId);
  for (const e of d.entries) {
    if (e.direction === 'restrictive') markLockout(d, after, 'restrictive');
  }
  return d.finish(maker);
}
