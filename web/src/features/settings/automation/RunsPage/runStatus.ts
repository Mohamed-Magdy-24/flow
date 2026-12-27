/** Automation run statuses and their badge tones. */

export const STATUSES = ['queued', 'running', 'waiting', 'succeeded', 'failed', 'cancelled'] as const;

export const TONE: Record<string, 'success' | 'warning' | 'danger' | 'neutral'> = {
  succeeded: 'success',
  failed: 'danger',
  running: 'warning',
  waiting: 'warning',
  cancelled: 'neutral',
  queued: 'neutral',
};
