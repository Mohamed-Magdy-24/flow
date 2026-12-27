import { actionMap } from '../../domain/rules/actions.js';
import { type Rule } from '../../domain/rules/rule.js';
import type { RuleInput, RuleView } from './part_2.js';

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
