import type pg from 'pg';
import { evaluateCondition, type CycleCondition } from '../domain/cycle-condition.js';

export interface BranchChoice {
  /** The stage the paper goes to next, or null when the chosen side ends the cycle. */
  nextStep: number | null;
  branch: 'true' | 'false';
  nodeLabel: string | null;
}

type Tx = pg.PoolClient;

/**
 * Reads a node's true/false branch for a paper. The condition and the two sides are data on the
 * cycle, so nothing here knows what the rule is about. A node with no condition, or a condition with
 * no configured sides, leaves the paper on its normal next stage.
 */
export async function chooseBranch(
  tx: Tx,
  input: { workflowId: string; stepNo: number; paper: { amount: string | null; payload: Record<string, unknown> } },
): Promise<BranchChoice | null> {
  const node = await tx.query('SELECT id, label, condition FROM cycle_nodes WHERE workflow_id = $1 AND step_no = $2', [input.workflowId, input.stepNo]);
  const row = node.rows[0];
  if (!row) return null;
  const condition = (row.condition ?? null) as CycleCondition | null;
  if (!condition) return null;
  const sides = await tx.query(
    `SELECT e.branch, n.step_no, n.label
     FROM cycle_edges e JOIN cycle_nodes n ON n.id = e.to_node
     WHERE e.from_node = $1 AND e.branch IS NOT NULL`,
    [row.id],
  );
  if (sides.rowCount === 0) return null;
  const branch = evaluateCondition(condition, input.paper) ? 'true' : 'false';
  const side = sides.rows.find((r) => r.branch === branch);
  if (!side) return null;
  return { nextStep: (side.step_no as number | null) ?? null, branch, nodeLabel: (side.label as string | null) ?? (row.label as string | null) };
}
