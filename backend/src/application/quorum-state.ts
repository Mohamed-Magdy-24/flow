import { DocumentStatus } from '../domain/document-state.js';
import type pg from 'pg';
import { quorumOf } from '../domain/quorum.js';
import type { WorkflowStep } from '../domain/workflow.js';

/**
 * Parallel approval (#15) as the paper's screen reads it: how many approvers
 * the open stage needs, how many seats have voted, and whether this account's
 * seat already has.
 */
export async function quorumState(
  pool: pg.Pool,
  input: { documentId: string; revision: number; status: string; step: WorkflowStep | null; userId: string },
): Promise<{ quorum: { required: number; approved: number } | null; alreadyVoted: boolean }> {
  const { step } = input;
  if (!step || input.status !== DocumentStatus.InReview) return { quorum: null, alreadyVoted: false };
  const required = quorumOf(step);
  if (required <= 1) return { quorum: { required, approved: 0 }, alreadyVoted: false };
  const votes = await pool.query<{ approver_id: string; authority_id: string }>(
    'SELECT approver_id, authority_id FROM step_approvals WHERE document_id = $1 AND revision = $2 AND step_no = $3',
    [input.documentId, input.revision, step.stepNo],
  );
  return {
    quorum: { required, approved: votes.rowCount ?? 0 },
    alreadyVoted: votes.rows.some((v) => v.approver_id === input.userId || v.authority_id === input.userId),
  };
}
