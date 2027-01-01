import { __AutomationRunner_approvePaper as __delegate_AutomationRunner_approvePaper } from './approve-node.js';
import { __AutomationRunner_conditionWait as __delegate_AutomationRunner_conditionWait, type ConditionWaitConfig } from './condition-waits.js';
import { __AutomationRunner_executeStep as __delegate_AutomationRunner_executeStep, __AutomationRunner_expandEvents as __delegate_AutomationRunner_expandEvents } from './step-execution.js';
import { __AutomationRunner_performNode as __delegate_AutomationRunner_performNode, __AutomationRunner_nextPlan as __delegate_AutomationRunner_nextPlan, __AutomationRunner_recordFailure as __delegate_AutomationRunner_recordFailure } from './node-performance-and-failure.js';
import { __AutomationRunner_runDetail as __delegate_AutomationRunner_runDetail, __AutomationRunner_recordSuccess as __delegate_AutomationRunner_recordSuccess } from './run-detail-and-success.js';
import { conflict, forbidden, notFound } from '../../shared/errors.js';
import { can } from '../../domain/capabilities.js';
import type { Principal } from '../../domain/authorization.js';
import { type AutomationReason } from '../../domain/automation-policy.js';
import { type AutomationDefinition, type DefinitionNode } from '../../domain/automation-definition.js';
import { type AutomationContext } from '../../domain/automation-condition.js';
import type { EventRow, RunRow, StepRow, VersionRow, WorkflowRow } from '../../infrastructure/repositories/automation-repository.js';
import { RunStatus, StepStatus } from '../../domain/automation-status.js';
import type { AutomationActionHandlers } from '../automation-action-handlers.js';
import { AutomationEngineCore, messageOf, type AutomationEngineDeps, type NodeResult, type TickResult } from '../automation-engine-core.js';

export class AutomationRunner extends AutomationEngineCore {
constructor(
    deps: AutomationEngineDeps,
     readonly handlers: AutomationActionHandlers,
  ) {
    super(deps);
  }
async tick(): Promise<TickResult> {
    const recovered = await this.repo.reclaimStaleSteps(this.pool);
    for (const stepId of recovered) {
      this.deps.log.warn({ stepId, reasonCode: 'stale_lease_recovered' }, 'a step whose process stopped was taken back');
    }
    const woken = await this.repo.claimDueWaits(this.pool, this.deps.config.leaseSeconds);
    for (const wait of woken) await this.completeWait(wait.id);
    const expanded = await this.expandEvents(this.deps.config.batch);
    const ready = await this.repo.readySteps(this.pool, this.deps.config.batch);
    let executed = 0;
    let dead = 0;
    for (const stepId of ready) {
      const outcome = await this.executeStep(stepId);
      if (outcome === 'succeeded' || outcome === 'waiting' || outcome === 'failed') executed += 1;
      if (outcome === 'dead') dead += 1;
    }
    return { recovered: recovered.length, woken: woken.length, expanded, executed, dead };
  }
 async completeWait(stepId: string): Promise<void> {
    const step = await this.repo.step(this.pool, stepId);
    if (!step) return;
    const run = await this.repo.run(this.pool, step.runId);
    if (!run) return;
    const version = await this.repo.version(this.pool, run.versionId);
    const node = version?.definition.nodes.find((n) => n.id === step.nodeId) ?? null;
    if (!version || !node) return;
    await this.recordSuccess({
      step,
      run,
      node,
      version,
      result: { kind: 'continue', output: { waitedUntil: step.waitUntil ? step.waitUntil.toISOString() : null } },
      startedAt: this.now(),
    });
  }
 async notifyFailure(runId: string, reasonCode: AutomationReason, detail: string): Promise<void> {
    try {
      const run = await this.repo.run(this.pool, runId);
      if (!run) return;
      const workflow = await this.repo.workflow(this.pool, run.workflowId);
      if (!workflow) return;
      const createdPaperId = String(run.cursor.vars?.createdPaperId ?? '') || String(run.documentId ?? '');
      const raised = createdPaperId ? await this.repo.documentById(this.pool, createdPaperId) : null;
      const payload = {
        workflowId: workflow.id,
        workflowNameEn: workflow.nameEn,
        workflowNameAr: workflow.nameAr,
        runId: run.id,
        reasonCode,
        detail: detail.slice(0, 500),
        ...(raised ? { paperId: raised.id, paperNumber: run.documentNumber ?? raised.number ?? null } : {}),
      };
      const recipients = new Set<string>([workflow.ownerUserId]);
      if (raised?.creatorId) recipients.add(raised.creatorId);
      await this.deps.notifications.insertMany(
        this.pool,
        [...recipients].map((userId) => ({
          userId,
          documentId: raised ? raised.id : run.documentId,
          event: 'automation_run_failed',
          payload,
        })),
      );
    } catch (err) {
      this.deps.log.error({ runId, reasonCode, err: messageOf(err) }, 'the failure notice could not be written');
    }
  }
 async finishCancelled(run: RunRow, step: StepRow): Promise<void> {
    await this.repo.cancelStep(this.pool, step.id);
    await this.repo.cancelOpenSteps(this.pool, run.id);
    await this.repo.finishRun(this.pool, run.id, 'cancelled', 'run_cancelled', null);
  }
async cancel(p: Principal, runId: string): Promise<void> {
    if (!can(p, 'admin.automations')) throw forbidden('Only the CFO, GM or administrator can stop a run');
    const run = await this.repo.run(this.pool, runId);
    if (!run) throw notFound('Run not found');
    if (run.status === RunStatus.Succeeded || run.status === RunStatus.Failed || run.status === RunStatus.Cancelled) throw conflict('This run has already finished');
    await this.repo.requestCancel(this.pool, runId, p.id);
    await this.repo.cancelOpenSteps(this.pool, runId);
    await this.repo.finishRun(this.pool, runId, RunStatus.Cancelled, 'run_cancelled', null);
    await this.deps.audit.append(this.pool, { actorId: p.id, entity: 'automation_run', entityId: runId, action: 'cancel', before: { status: run.status }, after: { status: RunStatus.Cancelled } });
    this.deps.log.info({ runId, by: p.id }, 'automation run cancelled');
  }
async replay(p: Principal, stepId: string): Promise<void> {
    if (!can(p, 'admin.automations')) throw forbidden('Only the CFO, GM or administrator can replay a step');
    const step = await this.repo.step(this.pool, stepId);
    if (!step) throw notFound('Step not found');
    if (step.status !== StepStatus.Dead) throw conflict('Only a step that gave up can be replayed');
    const done = await this.repo.replayStep(this.pool, { id: stepId, by: p.id });
    if (!done) throw conflict('The step could not be replayed');
    await this.repo.reopenRun(this.pool, step.runId);
    await this.deps.audit.append(this.pool, { actorId: p.id, entity: 'automation_step', entityId: stepId, action: 'replay', before: { status: StepStatus.Dead }, after: { status: StepStatus.Pending } });
    this.deps.log.info({ stepId, runId: step.runId, by: p.id, reasonCode: step.reasonCode }, 'automation step replayed');
  }

  approvePaper(args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow }, config: { executorUserId?: string | null | undefined }): Promise<NodeResult> { return __delegate_AutomationRunner_approvePaper.call(this, args, config); }
  conditionWait(config: ConditionWaitConfig, args: { run: RunRow; event: EventRow; step: StepRow; context: AutomationContext }): NodeResult { return __delegate_AutomationRunner_conditionWait.call(this, config, args); }
  executeStep(stepId: string): Promise<'succeeded' | 'waiting' | 'failed' | 'dead' | 'skipped' | 'cancelled'> { return __delegate_AutomationRunner_executeStep.call(this, stepId); }
  expandEvents(limit?: number): Promise<number> { return __delegate_AutomationRunner_expandEvents.call(this, limit); }
  performNode(args: {
    node: DefinitionNode;
    run: RunRow;
    workflow: WorkflowRow;
    version: VersionRow;
    principal: Principal;
    step: StepRow;
    context: AutomationContext;
    event: EventRow;
  }): Promise<NodeResult> { return __delegate_AutomationRunner_performNode.call(this, args); }
  nextPlan(definition: AutomationDefinition, node: DefinitionNode, run: RunRow, result: NodeResult): { next: string | null; stack: { node: string; index: number; count: number }[]; loopIndex: number } { return __delegate_AutomationRunner_nextPlan.call(this, definition, node, run, result); }
  recordFailure(input: { step: StepRow; run: RunRow | null; node: DefinitionNode | null; err: unknown; startedAt: Date }): Promise<'failed' | 'dead'> { return __delegate_AutomationRunner_recordFailure.call(this, input); }
  runDetail(runId: string): Promise<{
    run: RunRow;
    workflow: WorkflowRow | null;
    version: VersionRow | null;
    event: EventRow | null;
    steps: (StepRow & { attempts: unknown[] })[];
    document: { id: string; number: string | null } | null;
    cancelledByName: string | null;
    actorName: string | null;
  }> { return __delegate_AutomationRunner_runDetail.call(this, runId); }
  recordSuccess(input: { step: StepRow; run: RunRow; node: DefinitionNode; version: VersionRow; result: NodeResult; startedAt: Date }): Promise<void> { return __delegate_AutomationRunner_recordSuccess.call(this, input); }
}

