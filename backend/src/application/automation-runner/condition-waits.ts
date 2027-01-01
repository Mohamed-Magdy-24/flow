import { AUTOMATION_LIMITS } from '../../domain/automation-policy.js';
import { evaluateCondition, paperFieldRefs, readsRunPaper, type AutomationContext } from '../../domain/automation-condition.js';
import type { Condition } from '../../domain/automation-definition.js';
import type { EventRow, RunRow, StepRow } from '../../infrastructure/repositories/automation-repository.js';
import { StepFailure, type NodeResult } from '../automation-engine-core.js';
import { AutomationRunner } from './automation-runner.js';

export interface ConditionWaitConfig {
  readonly condition: Condition;
  readonly pollSeconds?: number | undefined;
  readonly maxSeconds?: number | undefined;
}

/**
 * A wait that names a condition instead of a time. The run keeps looking at the condition and moves on
 * the first time it holds. Two rules decide what happens when it cannot hold: a condition that needs the
 * run's paper, on a run the event gave no paper to, fails at once with that cause named rather than
 * waiting for a value that will never arrive; and the looking stops at a bound, so no run waits forever.
 */
export const __AutomationRunner_conditionWait: AutomationRunner['conditionWait'] = function(this: AutomationRunner, config: ConditionWaitConfig, args: {
    run: RunRow;
    event: EventRow;
    step: StepRow;
    context: AutomationContext;
  }): NodeResult {
    const now = this.now();
    if (!args.run.documentId && !args.event.documentId && readsRunPaper(config.condition)) {
      throw new StepFailure('paper_not_found', false, 'this run has no paper - the event did not carry one');
    }
    const declared = args.context.paper?.typeFields;
    if (declared) {
      const missing = paperFieldRefs(config.condition).filter((key) => !declared.includes(key));
      if (missing.length > 0) {
        throw new StepFailure('field_unknown', false, `the paper's type declares no field ${missing.join(', ')}, so this wait can never be met`);
      }
    }
    if (evaluateCondition(config.condition, args.context)) {
      return { kind: 'continue', output: { conditionMet: true, lookedAt: now.toISOString() } };
    }
    const boundMs = (config.maxSeconds ?? AUTOMATION_LIMITS.maxWaitSeconds) * 1000;
    const waitedMs = now.getTime() - args.run.createdAt.getTime();
    if (waitedMs > boundMs) {
      throw new StepFailure('wait_too_long', false, `the condition was still not true after ${Math.round(waitedMs / 1000)}s`);
    }
    const pollSeconds = config.pollSeconds ?? 30;
    return {
      kind: 'wait',
      until: new Date(now.getTime() + pollSeconds * 1000),
      condition: true,
      output: { conditionMet: false, lookedAt: now.toISOString(), pollSeconds },
    };
  };
