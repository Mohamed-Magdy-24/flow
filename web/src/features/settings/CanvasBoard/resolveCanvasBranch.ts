import { type Board, type BoardNode } from './boardTypes';

export type CanvasBranchResult =
  | { ok: true; branch: string | null }
  | { ok: false; refuseKey: 'canvas.sideTaken' | 'canvas.branchFull'; side?: string };

/**
 * Which branch a new wire leaving `fromId` takes: the armed side when one
 * was chosen, otherwise the first free side (or true/false for approvals).
 * Pure, so the refusal rules are testable without the canvas.
 */
export function resolveCanvasBranch(
  board: Board,
  fromId: string,
  armedSide: string | null,
  sidesOf: (node: BoardNode) => readonly string[] | null,
): CanvasBranchResult {
  const from = board.nodes.find((node) => node.id === fromId);
  const outgoing = board.edges.filter((edge) => edge.from === fromId);
  if (armedSide !== null) {
    if (outgoing.some((edge) => edge.branch === armedSide)) {
      return { ok: false, refuseKey: 'canvas.sideTaken', side: armedSide };
    }
    return { ok: true, branch: armedSide };
  }
  const sides = from ? sidesOf(from) : null;
  if (sides && sides.length > 0) {
    const taken = outgoing.map((edge) => edge.branch ?? '');
    const free = sides.find((side) => !taken.includes(side));
    return free ? { ok: true, branch: free } : { ok: false, refuseKey: 'canvas.branchFull' };
  }
  if (from?.kind === 'approval' && outgoing.length > 0) {
    const taken = outgoing.map((edge) => edge.branch ?? null);
    if (!taken.includes('true')) return { ok: true, branch: 'true' };
    if (!taken.includes('false')) return { ok: true, branch: 'false' };
    return { ok: false, refuseKey: 'canvas.branchFull' };
  }
  return { ok: true, branch: null };
}
