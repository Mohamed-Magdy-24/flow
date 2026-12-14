/**
 * How many times an outbound call is attempted, and how long it waits between attempts. One schedule for
 * every outbound call Flow makes, so a push to a system of record and a stage notification are retried
 * and given up on the same way.
 */
export const MAX_ATTEMPTS = 5;

const BACKOFF_SECONDS = [30, 120, 600, 1800, 3600] as const;

/** The wait before the attempt after `attempt` (1 for the first retry), in seconds. */
export function backoffSeconds(attempt: number): number {
  return BACKOFF_SECONDS[Math.min(Math.max(attempt, 1), BACKOFF_SECONDS.length) - 1]!;
}

/** True when this failure was the last one the schedule allows, so the call becomes a dead letter. */
export function givesUpAfter(attempt: number): boolean {
  return attempt + 1 > MAX_ATTEMPTS;
}
