import { AutomationActionHandlers } from './automation-action-handlers.js';
import { AutomationRunner } from './automation-runner.js';
import type { AutomationEngineDeps, TickResult } from './automation-engine-core.js';
import type { Principal } from '../domain/authorization.js';
import type { EventRow, RunRow, StepRow, VersionRow, WorkflowRow } from '../infrastructure/repositories/automation-repository.js';

export type { AutomationConfig, AutomationEngineDeps, TickResult } from './automation-engine-core.js';

/**
 * Entry point only: scheduling and recording lives in AutomationRunner and the action handlers
 * in AutomationActionHandlers, over the shared AutomationEngineCore. The public surface is
 * unchanged; collaborators arrive from the composition root.
 */
export class AutomationEngine {
  private readonly runner: AutomationRunner;

  constructor(deps: AutomationEngineDeps) {
    this.runner = new AutomationRunner(deps, new AutomationActionHandlers(deps));
  }

  async tick(): Promise<TickResult> {
    return this.runner.tick();
  }

  async expandEvents(limit = 20): Promise<number> {
    return this.runner.expandEvents(limit);
  }

  async executeStep(stepId: string): Promise<'succeeded' | 'waiting' | 'failed' | 'dead' | 'skipped' | 'cancelled'> {
    return this.runner.executeStep(stepId);
  }

  async cancel(p: Principal, runId: string): Promise<void> {
    return this.runner.cancel(p, runId);
  }

  async replay(p: Principal, stepId: string): Promise<void> {
    return this.runner.replay(p, stepId);
  }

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
    return this.runner.runDetail(runId);
  }
}
