/**
 * The states an automation workflow, its versions, runs and steps move through.
 * Domain vocabulary, not storage detail: application services branch on these
 * values, so they live here and the repository rows only carry them.
 */
export const WorkflowStatus = { Draft: 'draft', Live: 'live', Paused: 'paused' } as const;
export type WorkflowStatus = (typeof WorkflowStatus)[keyof typeof WorkflowStatus];
export const VersionStatus = { Draft: 'draft', Published: 'published', Superseded: 'superseded' } as const;
export type VersionStatus = (typeof VersionStatus)[keyof typeof VersionStatus];
export const RunStatus = { Queued: 'queued', Running: 'running', Waiting: 'waiting', Succeeded: 'succeeded', Failed: 'failed', Cancelled: 'cancelled' } as const;
export type RunStatus = (typeof RunStatus)[keyof typeof RunStatus];
export const StepStatus = { Pending: 'pending', Running: 'running', Waiting: 'waiting', Succeeded: 'succeeded', Failed: 'failed', Dead: 'dead', Skipped: 'skipped', Cancelled: 'cancelled' } as const;
export type StepStatus = (typeof StepStatus)[keyof typeof StepStatus];
export type StepFailureStatus = Extract<StepStatus, typeof StepStatus.Failed | typeof StepStatus.Dead>;
