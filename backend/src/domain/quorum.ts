/**
 * Parallel approval (#15): a stage may need several distinct approvers before
 * the paper moves. The count is data the cycle's owner sets on the stage, so
 * no number is written into the engine; 1 is the single-approver behaviour
 * every existing cycle already has.
 */
export const QUORUM_MIN = 1;
export const QUORUM_MAX = 20;

/** A stored quorum the engine can trust, or null when the canvas saved something unreadable. */
export function parseQuorum(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return null;
  return raw >= QUORUM_MIN && raw <= QUORUM_MAX ? raw : null;
}

/** The quorum a stage runs with: its stored value, or 1 when it carries none. */
export function quorumOf(step: { approvalQuorum?: number | null | undefined }): number {
  return parseQuorum(step.approvalQuorum) ?? QUORUM_MIN;
}

/** Whether `votes` distinct approvals complete a stage needing `required`. */
export function quorumMet(required: number, votes: number): boolean {
  return votes >= quorumOf({ approvalQuorum: required });
}

/** Approvals still needed after `votes`, never below zero. */
export function quorumRemaining(required: number, votes: number): number {
  return Math.max(0, quorumOf({ approvalQuorum: required }) - Math.max(0, votes));
}
