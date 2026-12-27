import type { Principal } from '../../domain/authorization.js';
import { AUTOMATION_LIMITS, backoffDelayMs } from '../../domain/automation-policy.js';
import { loopConfigSchema, waitConfigSchema, type AutomationDefinition, type DefinitionNode } from '../../domain/automation-definition.js';
import { evaluateCondition, renderText, resolvePath, type AutomationContext } from '../../domain/automation-condition.js';
import type { EventRow, RunRow, StepRow, VersionRow, WorkflowRow } from '../../infrastructure/repositories/automation-repository.js';
import { StepFailure, actionNameOf, messageOf, recordsOwnAttempt, type NodeResult } from '../automation-engine-core.js';
import { AutomationRunner } from './part_0.js';

const __proto_AutomationRunner_performNode: AutomationRunner['performNode'] = async function(this: AutomationRunner, args: {
    node: DefinitionNode;
    run: RunRow;
    workflow: WorkflowRow;
    version: VersionRow;
    principal: Principal;
    step: StepRow;
    context: AutomationContext;
    event: EventRow;
  }) {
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
  };
try { AutomationRunner.prototype.performNode = __proto_AutomationRunner_performNode; } catch { queueMicrotask(() => { AutomationRunner.prototype.performNode = __proto_AutomationRunner_performNode; }); }

const __proto_AutomationRunner_nextPlan: AutomationRunner['nextPlan'] = function(this: AutomationRunner, definition: AutomationDefinition, node: DefinitionNode, run: RunRow, result: NodeResult) {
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
  };
try { AutomationRunner.prototype.nextPlan = __proto_AutomationRunner_nextPlan; } catch { queueMicrotask(() => { AutomationRunner.prototype.nextPlan = __proto_AutomationRunner_nextPlan; }); }

const __proto_AutomationRunner_recordFailure: AutomationRunner['recordFailure'] = async function(this: AutomationRunner, input: { step: StepRow; run: RunRow | null; node: DefinitionNode | null; err: unknown; startedAt: Date }) {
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
  };
try { AutomationRunner.prototype.recordFailure = __proto_AutomationRunner_recordFailure; } catch { queueMicrotask(() => { AutomationRunner.prototype.recordFailure = __proto_AutomationRunner_recordFailure; }); }
