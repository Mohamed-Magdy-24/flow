import { forbidden, notFound } from '../../shared/errors.js';
import type { Principal } from '../../domain/authorization.js';
import { AUTOMATION_LIMITS } from '../../domain/automation-policy.js';
import { isKnownFieldRef, referencedFieldKeys, type AutomationDefinition, type DefinitionIssue } from '../../domain/automation-definition.js';
import type { WorkflowRow } from '../../infrastructure/repositories/automation-repository.js';
import { canOpenDocument } from '../document-visibility.js';
import { mayReadThroughAutomation } from '../../domain/rules/fields.js';
import { AutomationService } from './part_0.js';
import { pathsOf } from './part_3.js';

const __proto_AutomationService_validate: AutomationService['validate'] = async function(this: AutomationService, definition: AutomationDefinition, workflow: WorkflowRow) {
    const issues: DefinitionIssue[] = [];
    const types = await this.repo.allTypeCodes(this.pool);
    const typeByCode = new Map(types.map((t) => [t.code, t]));
    const namedTypes = new Set<string>();
    for (const node of definition.nodes) {
      const config = node.config as Record<string, unknown>;
      if (node.kind === 'trigger') {
        for (const code of (config.typeCodes as string[] | undefined) ?? []) {
          namedTypes.add(code);
          if (!typeByCode.has(code)) issues.push({ code: 'type_unknown', nodeId: node.id, detail: code });
        }
      }
      if (node.kind === 'action' && config.action === 'create_paper' && typeof config.typeCode === 'string') {
        namedTypes.add(config.typeCode);
        if (!typeByCode.has(config.typeCode)) issues.push({ code: 'type_unknown', nodeId: node.id, detail: config.typeCode });
      }
    }

    // Every template path has to be one the engine can read.
    for (const node of definition.nodes) {
      for (const path of pathsOf(node.config)) {
        if (!isKnownFieldRef(path)) issues.push({ code: 'template_path_unknown', nodeId: node.id, detail: path });
      }
    }

    // Every form field a definition names has to belong to a type it can act on.
    const relevant = namedTypes.size > 0 ? types.filter((t) => namedTypes.has(t.code)) : types;
    const knownFields = new Set<string>();
    for (const type of relevant) {
      const schema = (type.formSchema ?? { fields: [] }) as { fields: { key: string }[] };
      for (const field of schema.fields ?? []) knownFields.add(field.key);
    }
    for (const key of referencedFieldKeys(definition)) {
      if (knownFields.has(key)) continue;
      const owner = definition.nodes.find((node) => JSON.stringify(node.config).includes(key));
      issues.push({ code: 'field_unknown', ...(owner ? { nodeId: owner.id } : {}), detail: key });
    }

    const statuses = new Set(await this.repo.statusCodes(this.pool));
    const roles = new Set(await this.repo.roleCodes(this.pool));
    for (const node of definition.nodes) {
      const config = node.config as Record<string, unknown>;
      if (node.kind === 'trigger') {
        for (const status of (config.statuses as string[] | undefined) ?? []) {
          if (!statuses.has(status)) issues.push({ code: 'status_unknown', nodeId: node.id, detail: status });
        }
        if (config.type === 'schedule' && !config.schedule) issues.push({ code: 'trigger_unknown', nodeId: node.id, detail: 'schedule' });
        if (config.type === 'field_changed' && !config.field) issues.push({ code: 'trigger_unknown', nodeId: node.id, detail: 'field' });
      }
      if (node.kind !== 'action') continue;
      if (config.action === 'assign_stage' && config.toRole && !roles.has(String(config.toRole))) {
        issues.push({ code: 'role_unknown', nodeId: node.id, detail: String(config.toRole) });
      }
      if (config.action === 'notify' && config.role && !roles.has(String(config.role))) {
        issues.push({ code: 'role_unknown', nodeId: node.id, detail: String(config.role) });
      }
      for (const key of ['toUserId', 'userId', 'creatorId'] as const) {
        const id = config[key];
        if (typeof id === 'string' && !(await this.repo.accountExists(this.pool, id))) issues.push({ code: 'account_unknown', nodeId: node.id, detail: id });
      }
      if (config.action === 'notify') {
        // An audience with nobody in it produces no recipients, and the step dies with a refusal the
        // person could have been told about before they published.
        if (config.audience === 'user' && !config.userId) issues.push({ code: 'notification_refused', nodeId: node.id, detail: 'audience_user' });
        if (config.audience === 'role' && !config.role) issues.push({ code: 'notification_refused', nodeId: node.id, detail: 'audience_role' });
      }
      if (config.action === 'decide' && config.target === 'created_paper') {
        // The one decision that can be settled from the definition alone: a paper the acting account
        // raised itself can never be decided by that account, because a creator may not decide their
        // own paper. Every other decide depends on the paper and stays a run-time question.
        const creator = definition.nodes.find((n) => n.kind === 'action' && (n.config as Record<string, unknown>).action === 'create_paper');
        const c = (creator?.config ?? {}) as Record<string, unknown>;
        const createdByActingAccount = c.creatorFrom === 'acting_account' || (c.creatorFrom === 'fixed' && c.creatorId === workflow.actingUserId);
        if (createdByActingAccount) issues.push({ code: 'acting_account_not_allowed', nodeId: node.id, detail: 'creator_is_acting_account' });
      }
      if (config.action === 'start_workflow') {
        const target = typeof config.workflowId === 'string' ? await this.repo.workflow(this.pool, config.workflowId) : null;
        if (!target || target.archivedAt) issues.push({ code: 'workflow_unknown', nodeId: node.id, detail: String(config.workflowId ?? '') });
        // A target with no published version cannot be started. A version is never un-published, so
        // this stays true for as long as the target is not archived.
        else if (!target.currentVersionId) issues.push({ code: 'version_not_published', nodeId: node.id, detail: String(config.workflowId) });
      }
      if (config.action === 'webhook') {
        const timeout = config.timeoutMs;
        /* v8 ignore start -- kept, not removed, and here is why it cannot be reached from a request.
         * The definition schema caps timeoutMs at AUTOMATION_LIMITS.maxTimeoutMs, the engine parses
         * the same schema before it runs a stored step, and no configuration import writes an
         * automation definition. So no API call can put a value here that trips it. It stays because
         * a row stored when the cap was different would otherwise reach the engine unchecked, and a
         * refusal at publish with a name is better than a failure at three in the morning. */
        if (typeof timeout === 'number' && (timeout < AUTOMATION_LIMITS.minTimeoutMs || timeout > AUTOMATION_LIMITS.maxTimeoutMs)) {
          issues.push({ code: 'timeout_out_of_range', nodeId: node.id, detail: String(timeout) });
        }
        /* v8 ignore stop */
      }
    }

    // The account the engine acts as has to be able to do what the workflow asks. A pending password
    // change is a transient state of a person, not a property of the definition, so it is reported on
    // the card and does not block publishing a workflow that is otherwise correct.
    issues.push(
      ...(await this.health(workflow, null)).issues
        .filter((issue) => issue.detail !== 'password_change_required')
        .map((issue) => ({ code: issue.code, detail: issue.detail })),
    );
    return issues;
  };
try { AutomationService.prototype.validate = __proto_AutomationService_validate; } catch { queueMicrotask(() => { AutomationService.prototype.validate = __proto_AutomationService_validate; }); }

const __proto_AutomationService_runForPaper: AutomationService['runForPaper'] = async function(this: AutomationService, p: Principal, runId: string) {
    const detail = await this.engine.runDetail(runId);
    const paper = detail.document;
    if (!paper) throw notFound('This run is not attached to a paper');
    const doc = await this.docs.get(this.pool, paper.id);
    if (!doc || !(await canOpenDocument(this.pool, this.docs, p, doc))) throw notFound('Document not found');
    const scope = {
      siteId: doc.siteId,
      departmentId: doc.departmentId ?? null,
      documentTypeId: doc.docTypeId,
      paperId: doc.id,
      paper: {
        id: doc.id,
        siteId: doc.siteId,
        departmentId: doc.departmentId ?? null,
        documentTypeId: doc.docTypeId,
        status: doc.status,
        creatorId: doc.creatorId,
        amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
        stepNo: doc.currentStep ?? null,
      },
    };
    if (!mayReadThroughAutomation(p, scope)) throw forbidden('You may not read this paper through automation');
    const run = detail.run;
    return {
      id: run.id,
      status: run.status,
      reasonCode: run.reasonCode,
      error: run.error,
      createdAt: run.createdAt,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      paper: { id: doc.id, number: run.documentNumber ?? doc.number ?? null },
      steps: detail.steps.map((step) => ({
        nodeId: step.nodeId,
        nodeKind: step.nodeKind,
        status: step.status,
        attempt: step.attempt,
        error: step.error ?? null,
      })),
    };
  };
try { AutomationService.prototype.runForPaper = __proto_AutomationService_runForPaper; } catch { queueMicrotask(() => { AutomationService.prototype.runForPaper = __proto_AutomationService_runForPaper; }); }
