import { DocumentStatus } from '../../domain/document-state.js';
import { __AutomationActionHandlers_setField as __delegate_AutomationActionHandlers_setField, __AutomationActionHandlers_createPaper as __delegate_AutomationActionHandlers_createPaper } from './field-and-paper-actions.js';
import { __AutomationActionHandlers_callWebhook as __delegate_AutomationActionHandlers_callWebhook } from './webhook-action.js';
import type { Principal } from '../../domain/authorization.js';
import { WITHHELD_TEXT, type AutomationVia } from '../../domain/automation-policy.js';
import { actionConfigSchema, type DefinitionNode } from '../../domain/automation-definition.js';
import { renderText, renderTextMarking, type AutomationContext } from '../../domain/automation-condition.js';
import type { EventRow, RunRow, StepRow, VersionRow, WorkflowRow } from '../../infrastructure/repositories/automation-repository.js';
import { AutomationEngineCore, StepFailure, refusal, type NodeResult } from '../automation-engine-core.js';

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
 async assignStage(
    args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'assign_stage' }>,
  ): Promise<NodeResult> {
    const doc = await this.paperFor(config.target, args);
    if (doc.status !== DocumentStatus.InReview) throw new StepFailure('step_not_open', false, `the paper is ${doc.status}, so no stage is open`);
    const toUserId = config.toUserId ?? (config.toRole ? await this.repo.firstAccountWithRole(this.pool, config.toRole, doc.siteId) : null);
    if (!toUserId) throw new StepFailure('account_unknown', false, 'no active account holds that role in this factory');
    try {
      await this.deps.actions.reassign(args.principal, doc.id, doc.version, toUserId);
    } catch (err) {
      throw refusal(err, 'assignment_refused');
    }
    return { kind: 'continue', output: { paperId: doc.id, toUserId } };
  }
 async decide(
    args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'decide' }>,
  ): Promise<NodeResult> {
    const doc = await this.paperFor(config.target, args);
    if (doc.status !== DocumentStatus.InReview || doc.currentStep === null) {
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
 async notify(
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
 async startWorkflow(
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

  setField(args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow }, config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'set_field' }>): Promise<NodeResult> { return __delegate_AutomationActionHandlers_setField.call(this, args, config); }
  createPaper(args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow }, config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'create_paper' }>): Promise<NodeResult> { return __delegate_AutomationActionHandlers_createPaper.call(this, args, config); }
  callWebhook(args: { run: RunRow; step: StepRow; context: AutomationContext }, config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'webhook' }>): Promise<NodeResult> { return __delegate_AutomationActionHandlers_callWebhook.call(this, args, config); }
}

