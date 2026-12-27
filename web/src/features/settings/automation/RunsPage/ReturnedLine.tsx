import type { AutomationAttempt } from '../../../../shared/api/types';
import '.././automation.css';
import { short } from './Short';

export function returnedLine(attempt: AutomationAttempt | undefined): string {
  if (!attempt) return '—';
  if (attempt.responseStatus !== null) return `${attempt.responseStatus} ${short(attempt.responseBody ?? '')}`.trim();
  return attempt.error ? short(attempt.error) : '—';
}
