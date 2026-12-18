import { withTransaction } from '../infrastructure/db/pool.js';
import { AppError } from '../shared/errors.js';
import type { Principal } from '../domain/authorization.js';
import {
  WITHHELD_TEXT,
  type AutomationReason,
  type AutomationVia,
} from '../domain/automation-policy.js';
import {
  actionConfigSchema,
  type DefinitionNode,
} from '../domain/automation-definition.js';
import { droppedTemplateKeys, renderJson, renderText, renderTextMarking, type AutomationContext } from '../domain/automation-condition.js';
import { assertFieldsEditable } from '../domain/rules/fields.js';
import { buildPayloadValidator } from '../domain/form-schema.js';
import type { EventRow, RunRow, StepRow, VersionRow, WorkflowRow } from '../infrastructure/repositories/automation-repository.js';
import { pinnedRequest } from '../shared/pinned-outbound.js';
import {
  AutomationEngineCore,
  StepFailure,
  isUniqueViolation,
  messageOf,
  refusal,
  type NodeResult,
} from './automation-engine-core.js';

/**
 * What an action node does: raise a paper, write a field, assign a stage, decide, call out,
 * notify, or start another workflow. Scheduling the steps that name these handlers, and
 * recording what they returned, is AutomationRunner; both share AutomationEngineCore.
 */
export class AutomationActionHandlers extends AutomationEngineCore {
  async performAction(args: {
    node: DefinitionNode;
    run: RunRow;
    workflow: WorkflowRow;
    version: VersionRow;
    principal: Principal;
    step: StepRow;
    context: AutomationContext;
    event: EventRow;
  }): Promise<NodeResult> {
    const parsed = actionConfigSchema.safeParse(args.node.config);
    if (!parsed.success) throw new StepFailure('action_unknown', false, `the action on node ${args.node.id} is not configured`);
    const config = parsed.data;
    switch (config.action) {
      case 'create_paper':
        return this.createPaper(args, config);
      case 'set_field':
        return this.setField(args, config);
      case 'assign_stage':
        return this.assignStage(args, config);
      case 'decide':
        return this.decide(args, config);
      case 'webhook':
        return this.callWebhook(args, config);
      case 'notify':
        return this.notify(args, config);
      case 'start_workflow':
        return this.startWorkflow(args, config);
    }
  }

  private async createPaper(
    args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'create_paper' }>,
  ): Promise<NodeResult> {
    const type = await this.repo.documentTypeByCode(this.pool, config.typeCode);
    if (!type) throw new StepFailure('type_unknown', false, `document type ${config.typeCode} does not exist`);
    const siteId = config.siteFrom === 'trigger' ? String(args.context.paper?.siteId ?? '') : String(config.siteId ?? '');
    if (!siteId) throw new StepFailure('definition_invalid', false, 'the new paper has no factory');
    const creatorId =
      config.creatorFrom === 'trigger_actor'
        ? String(args.event.actorId ?? '')
        : config.creatorFrom === 'fixed'
          ? String(config.creatorId ?? '')
          : args.principal.id;
    if (!creatorId) throw new StepFailure('account_unknown', false, 'the trigger carried no account to raise the paper for');
    const payload: Record<string, unknown> = {};
    for (const [key, template] of Object.entries(config.values)) payload[key] = renderText(template, args.context);
    const amount = config.amount ? renderText(config.amount, args.context).trim() : '';
    const currency = config.currency ? renderText(config.currency, args.context).trim() : '';

    // A step that re-runs after a crash finds the paper it already raised instead of raising a second.
    let documentId = await this.repo.documentOfStep(this.pool, args.step.id);
    if (!documentId) {
      try {
        const doc = await this.deps.lifecycle.createDraft(args.principal, {
          typeCode: config.typeCode,
          siteId,
          summary: renderText(config.summary, args.context).slice(0, 200) || type.code,
          amount: amount === '' ? null : amount,
          currency: currency === '' ? null : currency,
          payload,
          ...(creatorId !== args.principal.id ? { onBehalfOfId: creatorId } : {}),
          automationStepId: args.step.id,
        });
        documentId = doc.id;
      } catch (err) {
        if (isUniqueViolation(err)) documentId = await this.repo.documentOfStep(this.pool, args.step.id);
        else throw refusal(err, 'paper_create_refused');
      }
    }
    if (!documentId) throw new StepFailure('paper_create_refused', false, 'the paper was not created');
    // The run stands for the paper from the moment it exists, not from the moment the step finishes:
    // if the submit below is refused, the paper is real, and the failure notice has to be able to name
    // it and reach the person who triggered the automation.
    await this.repo.setRunDocument(this.pool, args.run.id, documentId);
    if (config.submit) {
      const doc = await this.repo.documentById(this.pool, documentId);
      if (doc && doc.status === 'DRAFT') {
        try {
          await this.deps.lifecycle.submit(args.principal, documentId, doc.version);
        } catch (err) {
          // The paper exists, carries a number and stays on the run: what was refused is the sending,
          // not the creation, and a notice that says "the paper could not be created" sends the person
          // looking for a paper that is sitting in their drafts.
          throw refusal(err, 'paper_submit_refused');
        }
      }
    }
    return { kind: 'continue', output: { paperId: documentId, submitted: config.submit }, vars: { createdPaperId: documentId } };
  }

  private async setField(
    args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'set_field' }>,
  ): Promise<NodeResult> {
    return withTransaction(this.pool, async (tx) => {
      const doc = await this.paperFor(config.target, args, tx);
      const type = await this.repo.documentTypeById(tx, doc.docTypeId);
      const value = renderText(config.value, args.context);
      // An automation is the system moving the paper, not a person with a role: the acting account's role
      // decides nothing about whether a field may be written. What a field genuinely cannot do is change
      // once the paper is closed - the content of an approved, paid or cancelled paper is what was
      // approved, paid or cancelled - or once this revision has been signed, because the mark is on the
      // words that were there. Everything else an ordinary field on a paper the workflow is acting on is
      // writable, including while it is in review: that is the whole point of a workflow on
      // paper_submitted, whose paper is always in review when it runs.
      const closed = doc.status === 'APPROVED' || doc.status === 'PAID' || doc.status === 'CANCELLED';
      const signed = await this.repo.hasSignatureOnRevision(tx, doc.id, doc.revision);
      if (closed || signed) {
        throw new StepFailure(
          'field_not_writable_in_state',
          false,
          signed ? `the paper has been signed on this revision, so its fields cannot change` : `the paper is ${doc.status}, so its fields cannot change`,
        );
      }
      // What the paper is approved on is not a workflow's to change once it has left draft. An automation
      // that could rewrite the amount while the paper waits at the CFO's stage would have the CFO
      // approve something they never read, which is the harm the guard exists for; a person who needs to
      // change it edits the paper or returns it. An ordinary field the node names - a purpose, a note,
      // the workflow's own bookkeeping - is writable at any open state, which is what a workflow on
      // paper_submitted is for.
      if (doc.status !== 'DRAFT' && doc.approvalFields.includes(config.field)) {
        throw new StepFailure(
          'field_not_writable_in_state',
          false,
          `${config.field} is what the paper is approved on, and the paper has left draft`,
        );
      }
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
      try {
        assertFieldsEditable(args.principal, scope, [config.field]);
      } catch (err) {
        const why = err instanceof AppError ? err.message : 'a rule forbids this field';
        throw new StepFailure('field_refused_by_rule', false, `${config.field} may not be written: ${why}`);
      }
      if (config.field === 'amount' || config.field === 'summary' || config.field === 'currency') {
        await this.repo.updateDocumentContent(tx, {
          id: doc.id,
          ...(config.field === 'amount' ? { amount: value === '' ? null : value } : {}),
          ...(config.field === 'currency' ? { currency: value === '' ? null : value } : {}),
          ...(config.field === 'summary' ? { summary: value } : {}),
        });
        await this.deps.audit.append(tx, {
          actorId: args.principal.id,
          entity: 'document',
          entityId: doc.id,
          action: 'automation_set_field',
          before: { field: config.field },
          after: { value, automation: { workflowId: args.run.workflowId, runId: args.run.id, stepId: args.step.id } },
        });
        return { kind: 'continue', output: { paperId: doc.id, field: config.field } };
      }
      const schema = (type?.formSchema ?? { amountRequired: false, fields: [] }) as { amountRequired: boolean; fields: { key: string; type: string }[] };
      const field = (schema.fields ?? []).find((f) => f.key === config.field);
      if (!field) throw new StepFailure('field_unknown', false, `document type ${type?.code ?? doc.docTypeId} has no field ${config.field}`);
      const coerced = field.type === 'number' ? Number(value.replace(/,/g, '')) : value;
      const payload = { ...doc.payload, [config.field]: coerced };
      const validator = buildPayloadValidator(schema as never);
      if (!validator.safeParse(payload).success) throw new StepFailure('payload_invalid', false, `${config.field} does not accept that value`);
      await this.repo.updateDocumentContent(tx, { id: doc.id, payload });
      await this.deps.audit.append(tx, {
        actorId: args.principal.id,
        entity: 'document',
        entityId: doc.id,
        action: 'automation_set_field',
        before: { field: config.field, value: doc.payload[config.field] ?? null },
        after: { value: coerced, automation: { workflowId: args.run.workflowId, runId: args.run.id, stepId: args.step.id } },
      });
      return { kind: 'continue', output: { paperId: doc.id, field: config.field } };
    });
  }

  private async assignStage(
    args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'assign_stage' }>,
  ): Promise<NodeResult> {
    const doc = await this.paperFor(config.target, args);
    if (doc.status !== 'IN_REVIEW') throw new StepFailure('step_not_open', false, `the paper is ${doc.status}, so no stage is open`);
    const toUserId = config.toUserId ?? (config.toRole ? await this.repo.firstAccountWithRole(this.pool, config.toRole, doc.siteId) : null);
    if (!toUserId) throw new StepFailure('account_unknown', false, 'no active account holds that role in this factory');
    try {
      await this.deps.actions.reassign(args.principal, doc.id, doc.version, toUserId);
    } catch (err) {
      throw refusal(err, 'assignment_refused');
    }
    return { kind: 'continue', output: { paperId: doc.id, toUserId } };
  }

  private async decide(
    args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'decide' }>,
  ): Promise<NodeResult> {
    const doc = await this.paperFor(config.target, args);
    if (doc.status !== 'IN_REVIEW' || doc.currentStep === null) {
      throw new StepFailure('paper_not_decidable', false, `the paper is ${doc.status}, so there is no stage to decide`);
    }
    const via: AutomationVia = { workflowId: args.run.workflowId, runId: args.run.id, stepId: args.step.id };
    try {
      if (config.decision === 'approve') {
        await this.deps.lifecycle.approve(args.principal, doc.id, doc.version, null, via);
      } else {
        await this.deps.lifecycle.returnDocument(args.principal, doc.id, doc.version, renderText(config.comment ?? '', args.context), undefined, via);
      }
    } catch (err) {
      throw refusal(err, 'paper_not_decidable');
    }
    return { kind: 'continue', output: { paperId: doc.id, decision: config.decision, step: doc.currentStep } };
  }

  private async callWebhook(
    args: { run: RunRow; step: StepRow; context: AutomationContext },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'webhook' }>,
  ): Promise<NodeResult> {
    const url = renderText(config.url, args.context);
    const body = renderJson(config.body, args.context);
    // What the body did not carry, by name: a hidden field makes a smaller body, and a smaller body has
    // to say what it left out or an outside system receives an order with no amount and no complaint.
    const droppedFields = droppedTemplateKeys(config.body, args.context);
    const headers: Record<string, string> = { 'content-type': 'application/json', ...config.headers, 'idempotency-key': args.step.idempotencyKey };
    const secret = this.deps.secrets.open(config.secret ?? null);
    if (secret) headers.authorization = `Bearer ${secret}`;
    const timeoutMs = config.timeoutMs ?? this.deps.config.httpTimeoutMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = this.now();
    try {
      const pinned = await pinnedRequest(url, { policy: 'lan', method: config.method, headers, body: JSON.stringify(body), signal: controller.signal, ...(this.deps.fetchImpl ? { fetchImpl: this.deps.fetchImpl } : {}) });
      const response = { ok: pinned.ok, status: pinned.status };
      const text = pinned.text;
      const durationMs = this.now().getTime() - startedAt.getTime();
      await this.repo.recordAttempt(this.pool, {
        stepId: args.step.id,
        outcome: response.ok ? 'succeeded' : response.status >= 500 ? 'failed' : 'refused',
        request: { method: config.method, url, body },
        droppedFields,
        responseStatus: response.status,
        responseBody: text,
        error: response.ok ? null : `HTTP ${response.status}`,
        reasonCode: response.ok ? null : 'outbound_http_error',
        startedAt,
        durationMs,
      });
      if (!response.ok) throw new StepFailure('outbound_http_error', response.status >= 500, `HTTP ${response.status}: ${text.slice(0, 300)}`);
      return { kind: 'continue', output: { status: response.status, url } };
    } catch (err) {
      if (err instanceof StepFailure) throw err;
      const timedOut = controller.signal.aborted;
      const reasonCode: AutomationReason = timedOut ? 'outbound_timeout' : 'outbound_network_error';
      const durationMs = this.now().getTime() - startedAt.getTime();
      await this.repo.recordAttempt(this.pool, {
        stepId: args.step.id,
        outcome: timedOut ? 'timeout' : 'failed',
        request: { method: config.method, url, body },
        droppedFields,
        responseStatus: null,
        responseBody: null,
        error: messageOf(err),
        reasonCode,
        startedAt,
        durationMs,
      });
      throw new StepFailure(reasonCode, true, messageOf(err));
    } finally {
      clearTimeout(timer);
    }
  }

  private async notify(
    args: { run: RunRow; workflow: WorkflowRow; principal: Principal; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'notify' }>,
  ): Promise<NodeResult> {
    const paperId = args.run.documentId;
    // A paper this run raised is the run's own paper: it has no trigger paper, so the creator and the
    // step holder have to be read from the paper the run created rather than from a trigger that never
    // existed. "Nobody was found to notify" was the engine withholding an answer it already held.
    const createdPaperId = String(args.run.cursor.vars?.createdPaperId ?? '');
    const targetPaperId = paperId ?? (createdPaperId || null);
    const recipients = new Set<string>();
    if (config.audience === 'owner') recipients.add(args.workflow.ownerUserId);
    if (config.audience === 'creator') {
      const fromContext = String(args.context.paper?.creatorId ?? '');
      const creator = fromContext || (createdPaperId ? String((await this.repo.documentById(this.pool, createdPaperId))?.creatorId ?? '') : '');
      if (creator) recipients.add(creator);
    }
    if (config.audience === 'step_holder' && targetPaperId) {
      const holder = await this.repo.currentStepHolder(this.pool, targetPaperId);
      if (holder) recipients.add(holder);
    }
    if (config.audience === 'user' && config.userId) recipients.add(config.userId);
    if (config.audience === 'role' && config.role) {
      for (const id of await this.repo.accountsWithRole(this.pool, config.role, String(args.context.paper?.siteId ?? '') || null)) recipients.add(id);
    }
    if (recipients.size === 0) throw new StepFailure('notification_refused', false, 'nobody was found to notify');
    // A notification names a hidden field with the withheld phrase instead of a blank, and the fields it
    // had to do that for go in the same left-out list the outbound body uses.
    const en = renderTextMarking(`${config.subjectEn}\n${config.bodyEn}`, args.context, WITHHELD_TEXT.en);
    const ar = renderTextMarking(`${config.subjectAr}\n${config.bodyAr}`, args.context, WITHHELD_TEXT.ar);
    const payload = {
      workflowId: args.workflow.id,
      workflowNameEn: args.workflow.nameEn,
      workflowNameAr: args.workflow.nameAr,
      runId: args.run.id,
      subjectEn: en.text.split('\n')[0] ?? '',
      subjectAr: ar.text.split('\n')[0] ?? '',
      bodyEn: en.text.split('\n').slice(1).join('\n'),
      bodyAr: ar.text.split('\n').slice(1).join('\n'),
    };
    await this.deps.notifications.insertMany(
      this.pool,
      [...recipients].map((userId) => ({ userId, documentId: targetPaperId, event: 'automation_notify', payload })),
    );
    return { kind: 'continue', output: { notified: [...recipients] }, dropped: [...new Set([...en.missing, ...ar.missing])] };
  }

  private async startWorkflow(
    args: { run: RunRow; step: StepRow; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'start_workflow' }>,
  ): Promise<NodeResult> {
    const target = await this.repo.workflow(this.pool, config.workflowId);
    if (!target || target.archivedAt) throw new StepFailure('workflow_unknown', false, 'the workflow this step starts does not exist');
    if (args.run.depth + 1 > this.deps.config.maxDepth) {
      throw new StepFailure('recursion_limit', false, `this would be ${args.run.depth + 1} workflows deep, the limit is ${this.deps.config.maxDepth}`);
    }
    const version = target.currentVersionId ? await this.repo.version(this.pool, target.currentVersionId) : null;
    if (!version) throw new StepFailure('version_not_published', false, 'the workflow it starts has no published version');
    const event = await this.repo.event(this.pool, args.run.eventId);
    if (event && (await this.paperOutOfReach(target, event))) {
      throw new StepFailure('paper_out_of_reach', false, 'the paper is outside the factories the account this workflow acts as can reach');
    }
    const runId = await this.repo.insertRun(this.pool, {
      workflowId: target.id,
      versionId: version.id,
      eventId: args.run.eventId,
      documentId: args.run.documentId,
      depth: args.run.depth + 1,
      parentRunId: args.run.id,
    });
    if (!runId) return { kind: 'continue', output: { started: false, reason: 'this workflow already ran for this event' } };
    await this.startRun(runId, version, args.event);
    return { kind: 'continue', output: { started: true, runId } };
  }
}
