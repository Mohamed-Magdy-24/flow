import type { AutomationRun } from '../../../../shared/api/types';
import '.././automation.css';

export function duration(run: AutomationRun, t: (k: string, o?: {[key: string]: unknown}) => string): string {
  if (!run.startedAt) return '—';
  const end = run.finishedAt ? new Date(run.finishedAt).getTime() : Date.now();
  const ms = end - new Date(run.startedAt).getTime();
  if (ms < 1000) return t('automation.runs.durationMs', { value: ms });
  if (ms < 60_000) return t('automation.runs.durationSeconds', { value: Math.round(ms / 1000) });
  return t('automation.runs.durationMinutes', { value: Math.round(ms / 60_000) });
}
