/** Automation run statuses and their badge tones, derived from the status enum. */
import { AutomationRunStatus, type AutomationStepStatus } from '../../../../shared/api/types';

export const STATUSES: readonly AutomationRunStatus[] = Object.values(AutomationRunStatus);

type RunTone = 'success' | 'warning' | 'danger' | 'neutral';
/** Badge tone per run or step status; step-only statuses keep their neutral tone. */
export const TONE: { [K in AutomationRunStatus | AutomationStepStatus]: RunTone } = {
  succeeded: 'success',
  failed: 'danger',
  running: 'warning',
  waiting: 'warning',
  cancelled: 'neutral',
  queued: 'neutral',
  pending: 'neutral',
  dead: 'neutral',
  skipped: 'neutral',
};
