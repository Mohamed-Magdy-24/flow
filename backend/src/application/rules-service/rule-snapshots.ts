import { actionMap } from '../../domain/rules/actions.js';
import { type Rule } from '../../domain/rules/rule.js';
import type { RuleInput, RuleView } from './access-questions-and-update.js';

export function snapshotOfInput(code: string, input: RuleInput): {[key: string]: unknown} {
  return {
    code,
    subject: input.subject,
    action: input.action,
    resource: input.resource,
    condition: input.condition ?? null,
    effect: input.effect,
    hardDeny: input.hardDeny ?? false,
    priority: input.priority ?? 0,
    expiresAt: input.expiresAt ?? null,
  };
}

export function snapshotOfRow(row: {[key: string]: unknown}): {[key: string]: unknown} {
  return {
    code: row.code,
    subject: {
      kind: row.subject_kind,
      userId: row.subject_user_id,
      roleCode: row.subject_role_code,
      siteId: row.subject_site_id,
      departmentId: row.subject_department_id,
    },
    action: row.action,
    resource: {
      kind: row.resource_kind,
      siteId: row.resource_site_id,
      departmentId: row.resource_department_id,
      documentTypeId: row.resource_document_type_id,
      stepId: row.resource_step_id,
      paperId: row.resource_paper_id,
      name: row.resource_name,
      counterpartSiteId: row.resource_counterpart_site_id,
    },
    condition: row.condition ?? null,
    effect: row.effect,
    hardDeny: row.hard_deny,
    priority: row.priority,
    expiresAt: row.expires_at,
  };
}

export function toView(rule: Rule): RuleView {
  return {
    id: rule.id,
    code: rule.code,
    subject: {
      kind: rule.subject.kind,
      userId: rule.subject.userId,
      roleCode: rule.subject.roleCode,
      siteId: rule.subject.siteId,
      departmentId: rule.subject.departmentId,
    },
    action: rule.action,
    verb: rule.action === '*' ? 'any' : (actionMap.get(rule.action)?.verb ?? 'view'),
    resource: {
      kind: rule.resource.kind,
      siteId: rule.resource.siteId,
      departmentId: rule.resource.departmentId,
      documentTypeId: rule.resource.documentTypeId,
      stepId: rule.resource.stepId,
      paperId: rule.resource.paperId,
      name: rule.resource.name,
      counterpartSiteId: rule.resource.counterpartSiteId,
    },
    condition: rule.condition,
    effect: rule.effect,
    hardDeny: rule.hardDeny,
    priority: rule.priority,
    expiresAt: rule.expiresAt,
    origin: rule.origin,
    note: rule.note,
  };
}

export function compareViews(a: RuleView, b: RuleView): number {
  if (a.hardDeny !== b.hardDeny) return a.hardDeny ? -1 : 1;
  const byAction = a.action.localeCompare(b.action);
  if (byAction !== 0) return byAction;
  return a.code.localeCompare(b.code);
}

import type { RuleSnapshot } from '../../domain/privilege-change/classify.js';
import type { Condition } from '../../domain/rules/condition.js';
import type { ResourceKind, RuleEffect, SubjectKind } from '../../domain/rules/rule.js';

/** The classifier's view of a stored rule row. */
export function ruleSnapshotOfRow(row: {[key: string]: unknown}): RuleSnapshot {
  return {
    subject: {
      kind: row.subject_kind as SubjectKind,
      userId: (row.subject_user_id as string | null) ?? null,
      roleCode: (row.subject_role_code as string | null) ?? null,
      siteId: (row.subject_site_id as string | null) ?? null,
      departmentId: (row.subject_department_id as string | null) ?? null,
    },
    action: row.action as string,
    resource: {
      kind: row.resource_kind as ResourceKind,
      siteId: (row.resource_site_id as string | null) ?? null,
      departmentId: (row.resource_department_id as string | null) ?? null,
      documentTypeId: (row.resource_document_type_id as string | null) ?? null,
      stepId: (row.resource_step_id as string | null) ?? null,
      paperId: (row.resource_paper_id as string | null) ?? null,
      name: (row.resource_name as string | null) ?? null,
      counterpartSiteId: (row.resource_counterpart_site_id as string | null) ?? null,
    },
    condition: (row.condition as Condition | null) ?? null,
    effect: row.effect as RuleEffect,
    hardDeny: row.hard_deny === true,
    priority: row.priority as number,
    expiresAt: row.expires_at ? new Date(row.expires_at as string).toISOString() : null,
    note: (row.note as string | null) ?? null,
  };
}

/** The base a proposal is hashed against: identity plus the classifier snapshot. */
export function ruleBaseOfRow(row: {[key: string]: unknown}): {[key: string]: unknown} {
  return { id: row.id, code: row.code, origin: row.origin, rule: ruleSnapshotOfRow(row) };
}

export interface NormalisedRuleColumns {
  subject_kind: SubjectKind; subject_user_id: string | null; subject_role_code: string | null;
  subject_site_id: string | null; subject_department_id: string | null; action: string;
  resource_kind: ResourceKind; resource_site_id: string | null; resource_department_id: string | null;
  resource_document_type_id: string | null; resource_step_id: string | null; resource_paper_id: string | null;
  resource_name: string | null; resource_counterpart_site_id: string | null; condition: Condition | null;
  effect: RuleEffect; hard_deny: boolean; priority: number; expires_at: string | null; note: string | null;
}

/** The classifier's view of a proposed rule, from the normalised columns. */
export function ruleSnapshotOfColumns(c: NormalisedRuleColumns): RuleSnapshot {
  return {
    subject: { kind: c.subject_kind, userId: c.subject_user_id, roleCode: c.subject_role_code, siteId: c.subject_site_id, departmentId: c.subject_department_id },
    action: c.action,
    resource: { kind: c.resource_kind, siteId: c.resource_site_id, departmentId: c.resource_department_id, documentTypeId: c.resource_document_type_id, stepId: c.resource_step_id, paperId: c.resource_paper_id, name: c.resource_name, counterpartSiteId: c.resource_counterpart_site_id },
    condition: c.condition, effect: c.effect, hardDeny: c.hard_deny, priority: c.priority,
    expiresAt: c.expires_at ? new Date(c.expires_at).toISOString() : null, note: c.note,
  };
}
