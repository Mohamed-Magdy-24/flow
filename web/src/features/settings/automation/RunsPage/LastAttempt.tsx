import type { AutomationAttempt, AutomationStep } from '../../../../shared/api/types';
import '.././automation.css';

export function lastAttempt(step: AutomationStep): AutomationAttempt | undefined {
  if (!step.attempts.length) return undefined;
  return [...step.attempts].sort((a, b) => b.attemptNo - a.attemptNo)[0];
}
