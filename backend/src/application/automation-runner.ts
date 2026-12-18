import { withTransaction } from '../infrastructure/db/pool.js';
import { conflict, forbidden, notFound } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import {
  AUTOMATION_LIMITS,
  backoffDelayMs,
  stepIdempotencyKey,
  type AutomationReason,
} from '../domain/automation-policy.js';
import {
  loopConfigSchema,
  waitConfigSchema,
  type AutomationDefinition,
  type DefinitionNode,
} from '../domain/automation-definition.js';
import { evaluateCondition, renderText, resolvePath, type AutomationContext } from '../domain/automation-condition.js';
import type { EventRow, RunRow, StepRow, VersionRow, WorkflowRow } from '../infrastructure/repositories/automation-repository.js';
import type { AutomationActionHandlers } from './automation-action-handlers.js';
import {
  AutomationEngineCore,
  StepFailure,
  actionNameOf,
  messageOf,
  recordsOwnAttempt,
  triggerOfVersion,
  type AutomationEngineDeps,
  type NodeResult,
  type TickResult,
} from './automation-engine-core.js';

/**
 * Scheduling and recording: expanding events into runs, claiming due steps, walking the node
 * graph, and writing each outcome — success, wait, failure with backoff, cancellation, replay.
 * The work an action node names is AutomationActionHandlers, injected here; both share
 * AutomationEngineCore.
 */
export class AutomationRunner extends AutomationEngineCore {
  constructor(
    deps: AutomationEngineDeps,
    private readonly handlers: AutomationActionHandlers,
  ) {
    super(deps);
  }

  /** One pass of the engine. Called under the cluster-wide lock, so two replicas never tick together. */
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

  // ---------------------------------------------------------------- expanding an event into runs

  /**
   * Turns pending events into runs, one per workflow that hears the type. The delivery row is the
   * guard: an event already handed to a workflow is not handed to it twice.
   */
  async expandEvents(limit = 20): Promise<number> {
    const events = await this.repo.pendingEvents(this.pool, limit);
    let created = 0;
    for (const event of events) {
      if (!(await this.repo.claimEvent(this.pool, event.id))) continue;
      const subscribers = await this.repo.subscribers(this.pool, event.type);
      let ran = 0;
      let filtered = 0;
      for (const subscriber of subscribers) {
        const version = await this.repo.version(this.pool, subscriber.versionId);
        if (!version) continue;
        const workflow = await this.repo.workflow(this.pool, subscriber.workflowId);
        if (!workflow || workflow.archivedAt) continue;
        const trigger = triggerOfVersion(version);
        if (!trigger) continue;
        const context = this.contextOf(event, null);
        const decision = this.matchesTrigger(trigger.config, event, context, workflow);
        if (decision !== null) {
          await this.repo.recordDelivery(this.pool, {
            eventId: event.id,
            workflowId: workflow.id,
            outcome: 'filtered',
            reasonCode: decision,
            runId: null,
          });
          filtered += 1;
          this.deps.log.info({ eventId: event.id, workflowId: workflow.id, type: event.type, reasonCode: decision }, 'event did not match the trigger of this workflow');
          continue;
        }
        if (await this.paperOutOfReach(workflow, event)) {
          await this.repo.recordDelivery(this.pool, {
            eventId: event.id,
            workflowId: workflow.id,
            outcome: 'filtered',
            reasonCode: 'paper_out_of_reach',
            runId: null,
          });
          filtered += 1;
          this.deps.log.info({ eventId: event.id, workflowId: workflow.id, reasonCode: 'paper_out_of_reach' }, 'the paper is out of reach for the account this workflow acts as, so no run was created');
          continue;
        }
        const runId = await this.repo.insertRun(this.pool, {
          workflowId: workflow.id,
          versionId: version.id,
          eventId: event.id,
          documentId: event.documentId,
          depth: 0,
          parentRunId: null,
        });
        if (!runId) continue;
        await this.repo.recordDelivery(this.pool, { eventId: event.id, workflowId: workflow.id, outcome: 'run', reasonCode: null, runId });
        await this.startRun(runId, version, event);
        created += 1;
        ran += 1;
      }
      await this.repo.closeEvent(this.pool, event.id, ran > 0 ? 'done' : filtered > 0 ? 'filtered' : 'done', ran > 0 ? null : 'condition_not_met');
    }
    return created;
  }

  // ---------------------------------------------------------------- executing a step

  async executeStep(stepId: string): Promise<'succeeded' | 'waiting' | 'failed' | 'dead' | 'skipped' | 'cancelled'> {
    const step = await this.repo.claimStep(this.pool, stepId, this.deps.config.leaseSeconds);
    if (!step) return 'skipped';
    const startedAt = this.now();
    let run: RunRow | null = null;
    let node: DefinitionNode | null = null;
    try {
      run = await this.repo.run(this.pool, step.runId);
      if (!run) {
        await this.repo.cancelStep(this.pool, step.id);
        return 'skipped';
      }
      if (run.cancelRequestedAt) {
        await this.finishCancelled(run, step);
        return 'cancelled';
      }
      if (run.status === 'succeeded' || run.status === 'failed' || run.status === 'cancelled') {
        await this.repo.cancelStep(this.pool, step.id);
        return 'skipped';
      }
      const version = await this.repo.version(this.pool, run.versionId);
      if (!version) throw new StepFailure('version_not_published', false, 'the version this run started on is gone');
      const workflow = await this.repo.workflow(this.pool, run.workflowId);
      if (!workflow || workflow.archivedAt) throw new StepFailure('workflow_archived', false, 'the workflow is archived');
      node = version.definition.nodes.find((n) => n.id === step.nodeId) ?? null;
      if (!node) throw new StepFailure('node_unknown', false, `node ${step.nodeId} is not in version ${version.versionNo}`);
      const principal = await this.deps.users.loadPrincipal(this.pool, workflow.actingUserId);
      if (!principal) {
        throw new StepFailure('acting_account_unavailable', false, 'the account this workflow acts as is disabled, suspended or gone');
      }
      const event = await this.repo.event(this.pool, run.eventId);
      if (!event) throw new StepFailure('internal_error', false, 'the event this run belongs to is gone');
      const context = await this.contextFor(run, event, principal);
      const result = await this.performNode({ node, run, workflow, version, principal, step, context, event });

      if (result.kind === 'wait') {
        const durationMs = this.now().getTime() - startedAt.getTime();
        await this.repo.recordAttempt(this.pool, {
          stepId: step.id,
          outcome: 'succeeded',
          request: { node: node.id, kind: 'wait', until: result.until.toISOString() },
          responseStatus: null,
          responseBody: null,
          error: null,
          reasonCode: null,
          startedAt,
          durationMs,
        });
        await this.repo.waitStep(this.pool, { id: step.id, until: result.until, durationMs, output: result.output });
        await this.repo.setRunStatus(this.pool, run.id, 'waiting');
        return 'waiting';
      }

      // The outbound call records its own attempt, with what it sent and what came back; every other
      // action records one line here.
      if (node.kind === 'action' && !recordsOwnAttempt(node)) {
        await this.repo.recordAttempt(this.pool, {
          stepId: step.id,
          outcome: 'succeeded',
          request: { node: node.id, action: actionNameOf(node) },
          droppedFields: result.kind === 'continue' ? result.dropped : undefined,
          responseStatus: null,
          responseBody: null,
          error: null,
          reasonCode: null,
          startedAt,
          durationMs: this.now().getTime() - startedAt.getTime(),
        });
      }
      await this.recordSuccess({ step, run, node, version, result, startedAt });
      return 'succeeded';
    } catch (err) {
      return this.recordFailure({ step, run, node, err, startedAt });
    }
  }

  private async performNode(args: {
    node: DefinitionNode;
    run: RunRow;
    workflow: WorkflowRow;
    version: VersionRow;
    principal: Principal;
    step: StepRow;
    context: AutomationContext;
    event: EventRow;
  }): Promise<NodeResult> {
    const { node, context } = args;
    switch (node.kind) {
      case 'condition': {
        const condition = (node.config as { condition?: unknown }).condition;
        const passed = evaluateCondition(condition as never, context);
        return { kind: 'continue', branch: passed, output: { branch: passed ? 'true' : 'false' } };
      }
      case 'loop': {
        const config = loopConfigSchema.safeParse(node.config);
        if (!config.success) throw new StepFailure('loop_unbounded', false, 'the loop is not configured');
        const items = resolvePath(context, config.data.items);
        if (!Array.isArray(items)) throw new StepFailure('field_unknown', false, `${config.data.items} is not a list`);
        if (items.length > config.data.maxIterations) {
          throw new StepFailure('loop_limit_reached', false, `${items.length} items, the loop is bounded at ${config.data.maxIterations}`);
        }
        return { kind: 'continue', output: { count: items.length, items: config.data.items } };
      }
      case 'wait': {
        const config = waitConfigSchema.safeParse(node.config);
        if (!config.success) throw new StepFailure('definition_invalid', false, 'the wait is not configured');
        const now = this.now();
        let until: Date;
        if (config.data.kind === 'duration') {
          until = new Date(now.getTime() + (config.data.seconds ?? 0) * 1000);
        } else {
          const parsed = Date.parse(renderText(config.data.at ?? '', context));
          if (!Number.isFinite(parsed)) throw new StepFailure('definition_invalid', false, 'the time the wait names could not be read');
          until = new Date(parsed);
        }
        if (until.getTime() - now.getTime() > AUTOMATION_LIMITS.maxWaitSeconds * 1000) {
          throw new StepFailure('wait_too_long', false, 'the wait is longer than the engine allows');
        }
        if (until.getTime() <= now.getTime()) return { kind: 'continue', output: { waitedUntil: until.toISOString() } };
        return { kind: 'wait', until, output: { waitedUntil: until.toISOString() } };
      }
      case 'end':
        return { kind: 'continue', output: {} };
      case 'action':
        return this.handlers.performAction(args);
      default:
        throw new StepFailure('node_unknown', false, `node kind ${node.kind} cannot run`);
    }
  }

  // ---------------------------------------------------------------- recording a step

  /**
   * Marks the step done and writes the next one, in one short transaction that also holds the run row.
   * The work itself already happened outside any transaction.
   */
  private async recordSuccess(input: { step: StepRow; run: RunRow; node: DefinitionNode; version: VersionRow; result: NodeResult; startedAt: Date }): Promise<void> {
    const { step, node, version, result, startedAt } = input;
    const durationMs = this.now().getTime() - startedAt.getTime();
    await withTransaction(this.pool, async (tx) => {
      const run = await this.repo.lockRun(tx, step.runId);
      if (!run) return;
      if (run.cancelRequestedAt) {
        await this.repo.cancelStep(tx, step.id);
        await this.repo.finishRun(tx, run.id, 'cancelled', 'run_cancelled', null);
        return;
      }
      await this.repo.succeedStep(tx, { id: step.id, output: result.kind === 'continue' ? result.output : null, durationMs });
      const plan = this.nextPlan(version.definition, node, run, result);
      const vars = { ...(run.cursor.vars ?? {}), ...(result.kind === 'continue' ? (result.vars ?? {}) : {}) };
      await this.repo.setRunCursor(tx, run.id, { next: plan.next, stack: plan.stack, vars });
      if (!plan.next) {
        await this.repo.finishRun(tx, run.id, 'succeeded', null, null);
        return;
      }
      const nextNode = version.definition.nodes.find((n) => n.id === plan.next);
      if (!nextNode) {
        await this.repo.finishRun(tx, run.id, 'failed', 'node_unknown', `node ${plan.next} is not in the definition`);
        return;
      }
      await this.repo.insertStep(tx, {
        runId: run.id,
        nodeId: nextNode.id,
        nodeKind: nextNode.kind,
        loopIndex: plan.loopIndex,
        idempotencyKey: stepIdempotencyKey({ workflowId: run.workflowId, eventId: run.eventId, nodeId: nextNode.id, loopIndex: plan.loopIndex }),
        input: {},
      });
      await this.repo.setRunStatus(tx, run.id, 'running');
    });
  }

  /**
   * A wait whose time has come is finished, not started again: the step that held the run is closed and
   * the run moves to the node after it. This is what a duration or a date means once it has passed.
   */
  private async completeWait(stepId: string): Promise<void> {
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

  /** Where the run goes after this node, including the loop frame it is in. */
  private nextPlan(
    definition: AutomationDefinition,
    node: DefinitionNode,
    run: RunRow,
    result: NodeResult,
  ): { next: string | null; stack: { node: string; index: number; count: number }[]; loopIndex: number } {
    const edges = definition.edges;
    const stack = [...(run.cursor.stack ?? [])].map((f) => ({ ...f }));
    const loopIndexOf = () => (stack.length > 0 ? stack[stack.length - 1]!.index : 0);
    let next: string | null = null;
    let loopIndex = loopIndexOf();

    if (node.kind === 'condition') {
      const branch = result.kind === 'continue' ? Boolean(result.branch) : false;
      next = edges.find((e) => e.from === node.id && e.when === (branch ? 'true' : 'false'))?.to ?? null;
    } else if (node.kind === 'loop') {
      const count = Number(result.kind === 'continue' ? (result.output.count ?? 0) : 0);
      if (count === 0) {
        next = edges.find((e) => e.from === node.id && e.when === 'done')?.to ?? null;
      } else {
        const body = edges.find((e) => e.from === node.id && e.when === 'body')?.to ?? null;
        stack.push({ node: node.id, index: 1, count });
        next = body;
        loopIndex = 1;
      }
    } else if (node.kind === 'end') {
      next = null;
    } else {
      const edge = edges.find((e) => e.from === node.id && e.when === null);
      if (!edge) {
        next = null;
      } else if (definition.nodes.some((n) => n.id === edge.to && n.kind === 'loop')) {
        const frame = stack[stack.length - 1];
        if (!frame) throw new StepFailure('loop_unbounded', false, 'a loop body returned to a loop that is not open');
        const loopNode = definition.nodes.find((n) => n.id === frame.node)!;
        if (frame.index < frame.count) {
          frame.index += 1;
          next = edges.find((e) => e.from === loopNode.id && e.when === 'body')?.to ?? null;
          loopIndex = frame.index;
        } else {
          stack.pop();
          next = edges.find((e) => e.from === loopNode.id && e.when === 'done')?.to ?? null;
          loopIndex = stack.length > 0 ? stack[stack.length - 1]!.index : 0;
        }
      } else {
        next = edge.to;
      }
    }
    return { next, stack, loopIndex };
  }

  private async recordFailure(input: { step: StepRow; run: RunRow | null; node: DefinitionNode | null; err: unknown; startedAt: Date }): Promise<'failed' | 'dead'> {
    const { step, run, node } = input;
    const failure = input.err instanceof StepFailure ? input.err : new StepFailure('internal_error', true, messageOf(input.err));
    const attempt = step.attempt;
    const retryable = failure.retryable && attempt < this.deps.config.retry.maxAttempts;
    const durationMs = this.now().getTime() - input.startedAt.getTime();
    const nextAttemptAt = retryable ? new Date(this.now().getTime() + backoffDelayMs(attempt, this.deps.config.retry, this.random)) : null;
    if (node?.kind === 'action' && !recordsOwnAttempt(node)) {
      await this.repo.recordAttempt(this.pool, {
        stepId: step.id,
        outcome: failure.retryable ? 'failed' : 'refused',
        request: { node: node.id, action: actionNameOf(node) },
        responseStatus: null,
        responseBody: null,
        error: failure.message,
        reasonCode: failure.reasonCode,
        startedAt: input.startedAt,
        durationMs,
      });
    }
    await this.repo.failStep(this.pool, {
      id: step.id,
      status: retryable ? 'failed' : 'dead',
      error: failure.message,
      reasonCode: failure.reasonCode,
      nextAttemptAt,
      durationMs,
    });
    this.deps.log.error(
      {
        workflowId: run?.workflowId ?? null,
        runId: run?.id ?? null,
        stepId: step.id,
        nodeId: step.nodeId,
        attempt,
        reasonCode: failure.reasonCode,
        retryable,
        err: failure.message,
      },
      'automation step failed',
    );
    if (!retryable) {
      await this.repo.finishRun(this.pool, step.runId, 'failed', failure.reasonCode, failure.message);
      await this.notifyFailure(step.runId, failure.reasonCode, failure.message);
      return 'dead';
    }
    return 'failed';
  }

  /**
   * The people who have to hear about a run that stopped.
   *
   * The workflow's owner hears about every failure, as before. When the run had already raised a paper,
   * the paper's creator hears too - with the paper's number, the reason and the fix - because a step
   * that half-succeeded must leave the successful half visible and tell a human. A draft nobody is told
   * about is the worse failure: the person who triggered the automation believes it worked.
   */
  private async notifyFailure(runId: string, reasonCode: AutomationReason, detail: string): Promise<void> {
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

  private async finishCancelled(run: RunRow, step: StepRow): Promise<void> {
    await this.repo.cancelStep(this.pool, step.id);
    await this.repo.cancelOpenSteps(this.pool, run.id);
    await this.repo.finishRun(this.pool, run.id, 'cancelled', 'run_cancelled', null);
  }

  // ---------------------------------------------------------------- a person's actions

  /** Stops a run. A call already in flight finishes, because it cannot be unsent, and the log says so. */
  async cancel(p: Principal, runId: string): Promise<void> {
    if (!can(p, 'admin.automations')) throw forbidden('Only the CFO, GM or administrator can stop a run');
    const run = await this.repo.run(this.pool, runId);
    if (!run) throw notFound('Run not found');
    if (run.status === 'succeeded' || run.status === 'failed' || run.status === 'cancelled') throw conflict('This run has already finished');
    await this.repo.requestCancel(this.pool, runId, p.id);
    await this.repo.cancelOpenSteps(this.pool, runId);
    await this.repo.finishRun(this.pool, runId, 'cancelled', 'run_cancelled', null);
    await this.deps.audit.append(this.pool, { actorId: p.id, entity: 'automation_run', entityId: runId, action: 'cancel', before: { status: run.status }, after: { status: 'cancelled' } });
    this.deps.log.info({ runId, by: p.id }, 'automation run cancelled');
  }

  /** Puts a dead-lettered step back in the queue with a fresh budget, keeping its history. */
  async replay(p: Principal, stepId: string): Promise<void> {
    if (!can(p, 'admin.automations')) throw forbidden('Only the CFO, GM or administrator can replay a step');
    const step = await this.repo.step(this.pool, stepId);
    if (!step) throw notFound('Step not found');
    if (step.status !== 'dead') throw conflict('Only a step that gave up can be replayed');
    const done = await this.repo.replayStep(this.pool, { id: stepId, by: p.id });
    if (!done) throw conflict('The step could not be replayed');
    await this.repo.reopenRun(this.pool, step.runId);
    await this.deps.audit.append(this.pool, { actorId: p.id, entity: 'automation_step', entityId: stepId, action: 'replay', before: { status: 'dead' }, after: { status: 'pending' } });
    this.deps.log.info({ stepId, runId: step.runId, by: p.id, reasonCode: step.reasonCode }, 'automation step replayed');
  }

  // ---------------------------------------------------------------- reading

  async runDetail(runId: string): Promise<{
    run: RunRow;
    workflow: WorkflowRow | null;
    version: VersionRow | null;
    event: EventRow | null;
    steps: (StepRow & { attempts: unknown[] })[];
    document: { id: string; number: string | null } | null;
    cancelledByName: string | null;
    actorName: string | null;
  }> {
    const run = await this.repo.run(this.pool, runId);
    if (!run) throw notFound('Run not found');
    const [workflow, version, event, steps] = await Promise.all([
      this.repo.workflow(this.pool, run.workflowId),
      this.repo.version(this.pool, run.versionId),
      this.repo.event(this.pool, run.eventId),
      this.repo.stepsOfRun(this.pool, runId),
    ]);
    const withAttempts = [];
    for (const step of steps) withAttempts.push({ ...step, attempts: await this.repo.attemptsOfStep(this.pool, step.id) });
    // The run page answers "which paper", "which account acted" and "who stopped it" from the record
    // itself, so it never has to make the reader hunt for an id.
    const document = run.documentId ? await this.repo.documentById(this.pool, run.documentId) : null;
    const cancelledByName = run.cancelledBy ? await this.repo.userName(this.pool, run.cancelledBy) : null;
    const actorName = workflow ? await this.repo.userName(this.pool, workflow.actingUserId) : null;
    return {
      run,
      workflow,
      version,
      event,
      steps: withAttempts,
      document: document ? { id: document.id, number: document.number } : null,
      cancelledByName,
      actorName,
    };
  }
}
