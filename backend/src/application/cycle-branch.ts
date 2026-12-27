import type pg from 'pg';
import { evaluateCondition, parseCondition } from '../domain/cycle-condition.js';
import { invalid } from '../shared/errors.js';

export interface BranchChoice {
  /** The stage the paper goes to next, or null when the chosen side ends the cycle. */
  nextStep: number | null;
  branch: 'true' | 'false' | null;
  nodeLabel: string | null;
  /** True when the canvas itself decided; false only for a legacy cycle with no canvas node. */
  fromCanvas: boolean;
}

type Tx = pg.PoolClient;

interface NodeRow {
  id: string;
  kind: string;
  label: string | null;
  step_no: number | null;
  condition: unknown;
}

/**
 * Where a paper goes after a stage, read from the canvas edges themselves.
 *
 * A stage with a condition sends the paper down its true or its false connection, whichever the
 * paper's own values choose; a stage without one follows its single connection; a stage with no
 * connection ends the cycle. Non-approval cards on the way are walked through. Nothing here falls
 * back to "the next stage number" when a canvas exists — that is how a paper that took the true
 * side used to be sent through the false side's stage as well. A condition whose chosen side is
 * missing or unreadable refuses the decision and leaves the paper where it is, naming the stage,
 * instead of guessing a route. Only a cycle with no canvas node for the stage at all (a legacy
 * cycle built from steps alone) reports `fromCanvas: false`, and the caller keeps its old order.
 */
export async function chooseNextStage(
  tx: Tx,
  input: {
    workflowId: string;
    stepNo: number;
    paper: { amount: string | null; payload: {[key: string]: unknown} };
    /**
     * The side a subflow stage leaves by, decided by its linked paper's outcome rather than by
     * anything on this paper. Only the stage the walk starts from reads it; a subflow reached
     * later in the walk is a stage the paper waits at, so the walk stops there.
     */
    branchOverride?: 'true' | 'false';
  },
): Promise<BranchChoice> {
  const start = await tx.query<NodeRow>(
    'SELECT id, kind, label, step_no, condition FROM cycle_nodes WHERE workflow_id = $1 AND step_no = $2',
    [input.workflowId, input.stepNo],
  );
  const first = start.rows[0];
  if (!first) return { nextStep: null, branch: null, nodeLabel: null, fromCanvas: false };
  // A canvas of cards with no connections at all is a picture, not a route: the stage order
  // the steps carry is the route those papers have always taken.
  const anyEdge = await tx.query('SELECT 1 FROM cycle_edges WHERE workflow_id = $1 LIMIT 1', [input.workflowId]);
  if ((anyEdge.rowCount ?? 0) === 0) return { nextStep: null, branch: null, nodeLabel: null, fromCanvas: false };

  let node: NodeRow = first;
  let branch: 'true' | 'false' | null = null;
  const seen = new Set<string>();
  for (;;) {
    if (seen.has(node.id)) {
      throw invalid(`Stage ${input.stepNo} leads back to itself on the canvas. A GM or CFO can fix the cycle, then the stage moves.`, { branch: 'cycle' });
    }
    seen.add(node.id);
    const edges = await tx.query<{ branch: 'true' | 'false' | null; to_node: string }>(
      'SELECT branch, to_node FROM cycle_edges WHERE workflow_id = $1 AND from_node = $2',
      [input.workflowId, node.id],
    );
    const hasCondition = node.condition !== null && node.condition !== undefined;
    let edge: { branch: 'true' | 'false' | null; to_node: string } | undefined;
    if (node.kind === 'subflow') {
      // The linked paper chose the side. Without its outcome there is no route to choose: the
      // paper is still waiting, and guessing a side would move it past a paper that has not run.
      if (!input.branchOverride || node.id !== first.id) {
        throw invalid(`Stage ${input.stepNo} waits on a linked paper, so it has no next stage until that paper finishes.`, { branch: 'subflow_waiting' });
      }
      branch = input.branchOverride;
      const sides = edges.rows.filter((e) => e.branch === branch);
      if (sides.length !== 1) {
        throw invalid(
          `Stage ${input.stepNo} sends this paper down its ${branch} side, but that side is not connected exactly once. A GM or CFO can fix the cycle, then the stage moves.`,
          { branch: 'side_not_connected' },
        );
      }
      edge = sides[0];
    } else if (hasCondition) {
      const condition = parseCondition(node.condition);
      if (!condition) {
        throw invalid(`Stage ${input.stepNo} carries a condition that cannot be read. A GM or CFO can fix the cycle, then the stage moves.`, { branch: 'unreadable_condition' });
      }
      branch = evaluateCondition(condition, input.paper) ? 'true' : 'false';
      const sides = edges.rows.filter((e) => e.branch === branch);
      if (sides.length !== 1) {
        throw invalid(
          `Stage ${input.stepNo} sends this paper down its ${branch} side, but that side is not connected exactly once. A GM or CFO can fix the cycle, then the stage moves.`,
          { branch: 'side_not_connected' },
        );
      }
      edge = sides[0];
    } else {
      if (edges.rows.some((e) => e.branch)) {
        throw invalid(`Stage ${input.stepNo} has a true/false connection but no condition. A GM or CFO can fix the cycle, then the stage moves.`, { branch: 'side_without_condition' });
      }
      if (edges.rows.length > 1) {
        throw invalid(`Stage ${input.stepNo} points at more than one next stage and carries no condition to choose between them. A GM or CFO can fix the cycle, then the stage moves.`, { branch: 'ambiguous_route' });
      }
      edge = edges.rows[0];
    }
    if (!edge) return { nextStep: null, branch, nodeLabel: node.label, fromCanvas: true };
    const target = await tx.query<NodeRow>('SELECT id, kind, label, step_no, condition FROM cycle_nodes WHERE id = $1', [edge.to_node]);
    const next = target.rows[0];
    if (!next) return { nextStep: null, branch, nodeLabel: node.label, fromCanvas: true };
    // An approval is decided by a person and a subflow by its linked paper; both are stages the
    // paper stops at. Anything else on the way is walked through.
    if (next.kind === 'approval' || next.kind === 'subflow') {
      return { nextStep: next.step_no, branch, nodeLabel: next.label ?? node.label, fromCanvas: true };
    }
    node = next;
  }
}

/** Backwards-compatible name: the branch a stage chooses, or null on a legacy cycle. */
export async function chooseBranch(
  tx: Tx,
  input: { workflowId: string; stepNo: number; paper: { amount: string | null; payload: {[key: string]: unknown} } },
): Promise<BranchChoice | null> {
  const choice = await chooseNextStage(tx, input);
  return choice.fromCanvas ? choice : null;
}
