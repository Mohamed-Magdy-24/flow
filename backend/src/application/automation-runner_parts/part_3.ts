import { withTransaction } from '../../infrastructure/db/pool.js';
import { notFound } from '../../shared/errors.js';
import { stepIdempotencyKey } from '../../domain/automation-policy.js';
import { type DefinitionNode } from '../../domain/automation-definition.js';
import type { RunRow, StepRow, VersionRow } from '../../infrastructure/repositories/automation-repository.js';
import { type NodeResult } from '../automation-engine-core.js';
import { AutomationRunner } from './part_0.js';

const __proto_AutomationRunner_runDetail: AutomationRunner['runDetail'] = async function(this: AutomationRunner, runId: string) {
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
  };
try { AutomationRunner.prototype.runDetail = __proto_AutomationRunner_runDetail; } catch { queueMicrotask(() => { AutomationRunner.prototype.runDetail = __proto_AutomationRunner_runDetail; }); }

const __proto_AutomationRunner_recordSuccess: AutomationRunner['recordSuccess'] = async function(this: AutomationRunner, input: { step: StepRow; run: RunRow; node: DefinitionNode; version: VersionRow; result: NodeResult; startedAt: Date }) {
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
  };
try { AutomationRunner.prototype.recordSuccess = __proto_AutomationRunner_recordSuccess; } catch { queueMicrotask(() => { AutomationRunner.prototype.recordSuccess = __proto_AutomationRunner_recordSuccess; }); }
