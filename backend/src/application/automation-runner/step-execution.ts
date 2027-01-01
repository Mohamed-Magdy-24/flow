import { type DefinitionNode } from '../../domain/automation-definition.js';
import type { RunRow } from '../../infrastructure/repositories/automation-repository.js';
import { StepFailure, actionNameOf, recordsOwnAttempt, triggerOfVersion } from '../automation-engine-core.js';
import { AutomationRunner } from './automation-runner.js';
import { RunStatus } from '../../domain/automation-status.js';

export const __AutomationRunner_executeStep: AutomationRunner['executeStep'] = async function(this: AutomationRunner, stepId: string) {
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
      if (run.status === RunStatus.Succeeded || run.status === RunStatus.Failed || run.status === RunStatus.Cancelled) {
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
        // A wait on a condition keeps the step ready and looks again on the next pass: no deadline, and a
        // state that changes is noticed without waiting for a clock.
        if (result.condition) {
          await this.repo.holdStep(this.pool, { id: step.id, nextLookAt: result.until, output: result.output });
          await this.repo.setRunStatus(this.pool, run.id, 'waiting');
          return 'waiting';
        }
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
  };

export const __AutomationRunner_expandEvents: AutomationRunner['expandEvents'] = async function(this: AutomationRunner, limit = 20) {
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
  };
