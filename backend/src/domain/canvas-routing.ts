import { parseCondition, type Branch } from './cycle-condition.js';

/**
 * The canvas as a route, in pure form: which edges a condition node must carry, and the order the
 * approval cards are numbered in. The runtime follows the same edges (cycle-branch.ts), so the
 * picture a GM or CFO draws is the route a paper really takes — true side, false side, and where
 * each side goes after that, never "the next number".
 */
export interface RoutingNode {
  id: string;
  kind: string;
  condition?: unknown;
}

export interface RoutingEdge {
  from: string;
  to: string;
  branch?: Branch | null;
}

/** The cards a paper stops at: an approval card saved before the split, and the two that replaced it. */
const STAGE_KINDS = new Set(['approval', 'sign', 'review', 'subflow']);
/** A paper card marks where a paper is raised; it is not a stage and nothing waits on it. */
const PAPER_KIND = 'paper';

/** Why this canvas cannot be a route, in words the editor can show; null when it can. */
export function branchGraphProblem(nodes: readonly RoutingNode[], edges: readonly RoutingEdge[]): string | null {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const seen = new Set<string>();
  for (const edge of edges) {
    const key = `${edge.from}->${edge.to}:${edge.branch ?? ''}`;
    if (seen.has(key)) return 'The same connection is drawn twice';
    seen.add(key);
    if (!byId.has(edge.from) || !byId.has(edge.to)) return 'An edge points at a node that is not on the canvas';
    if (edge.from === edge.to) return 'A node cannot point at itself';
  }
  for (const node of nodes) {
    const outgoing = edges.filter((e) => e.from === node.id);
    const hasCondition = node.condition !== null && node.condition !== undefined;
    // A subflow stage carries no condition: the linked paper's outcome is its question, and its
    // two sides are where completion and rejection send the waiting paper.
    if (node.kind === 'subflow') {
      if (hasCondition) return 'A subflow stage cannot carry a condition; the linked paper decides its side';
      const sides = outgoing.filter((e) => e.branch === 'true' || e.branch === 'false');
      if (outgoing.length !== 2 || sides.length !== 2) {
        return 'A subflow stage needs exactly two connections: one for true and one for false';
      }
      if (sides.filter((e) => e.branch === 'true').length !== 1 || sides.filter((e) => e.branch === 'false').length !== 1) {
        return 'A subflow stage needs one true connection and one false connection';
      }
    } else if (hasCondition) {
      if (!STAGE_KINDS.has(node.kind)) return 'Only a stage can carry a true/false condition';
      if (!parseCondition(node.condition)) return 'A condition needs a field, an operator and a value it can be read with';
      const sides = outgoing.filter((e) => e.branch === 'true' || e.branch === 'false');
      if (outgoing.length !== 2 || sides.length !== 2) {
        return 'A condition stage needs exactly two connections: one for true and one for false';
      }
      if (sides.filter((e) => e.branch === 'true').length !== 1 || sides.filter((e) => e.branch === 'false').length !== 1) {
        return 'A condition stage needs one true connection and one false connection';
      }
    } else if (node.kind === PAPER_KIND) {
      // A paper card that came from a call-paper card keeps both sides it was drawn with, so nothing
      // moves under a paper; only the true side is used, and the card says so in its own text.
      if (outgoing.length > 2) return 'A paper card keeps at most the two sides it was drawn with';
    } else if (outgoing.some((e) => e.branch)) {
      // A decision stage's own outcome is its branch: approved goes on, returned goes back to
      // whoever the false side names. It needs no field condition to have those two sides, which is
      // what the canvas asks for - the stage asks a person, not a value.
      if (!STAGE_KINDS.has(node.kind)) return 'A true/false connection can only leave a stage';
      const sides = outgoing.filter((e) => e.branch === 'true' || e.branch === 'false');
      if (outgoing.length !== 2 || sides.length !== 2) {
        return 'A stage with two outcomes needs exactly one true connection and one false connection';
      }
      if (sides.filter((e) => e.branch === 'true').length !== 1 || sides.filter((e) => e.branch === 'false').length !== 1) {
        return 'A stage with two outcomes needs one true connection and one false connection';
      }
    } else {
      if (outgoing.length > 1) return 'A stage without a condition can point at only one next stage';
    }
  }
  return null;
}

/**
 * Approval cards in route order: walk from the trigger (or a card nothing points at) following every
 * edge — true side before false side, so numbering is stable — then any card the edges never reach,
 * in the order given. Numbering is a label; routing follows the edges themselves.
 */
export function approvalOrder(nodes: readonly RoutingNode[], edges: readonly RoutingEdge[]): string[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, RoutingEdge[]>();
  for (const edge of edges) outgoing.set(edge.from, [...(outgoing.get(edge.from) ?? []), edge]);
  for (const list of outgoing.values()) {
    list.sort((a, b) => (a.branch === 'true' ? 0 : a.branch === 'false' ? 1 : 2) - (b.branch === 'true' ? 0 : b.branch === 'false' ? 1 : 2));
  }
  const pointedAt = new Set(edges.map((e) => e.to));
  const starts = nodes.filter((n) => n.kind === 'trigger');
  const roots = starts.length > 0 ? starts : nodes.filter((n) => !pointedAt.has(n.id));
  const order: string[] = [];
  const visited = new Set<string>();
  const queue = roots.map((n) => n.id);
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id) || !byId.has(id)) continue;
    visited.add(id);
    // A subflow is a stage the paper waits at, so it is numbered with the approvals.
    if (STAGE_KINDS.has(byId.get(id)!.kind)) order.push(id);
    for (const edge of outgoing.get(id) ?? []) queue.push(edge.to);
  }
  for (const node of nodes) {
    if (STAGE_KINDS.has(node.kind) && !visited.has(node.id)) order.push(node.id);
  }
  return order;
}
