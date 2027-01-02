import { type Board, type BoardEdge, type BoardNode } from './boardTypes';
import { emptyNode } from './boardNodeHelpers';
import { NODE_H, NODE_W } from './boardGeometry';

/**
 * His part 4: a card added between two cards on the wire. The wire that was there is cut in two —
 * the first half keeps the side it left by, so a True/False branch still leaves the same card the
 * same way — and the new card sits on the wire, between the two, where it can be seen.
 */
export interface SpliceResult {
  board: Board;
  node: BoardNode;
}

export function spliceEdge(board: Board, index: number, kind: string, label: string): SpliceResult | null {
  const edge = board.edges[index];
  if (!edge) return null;
  const from = board.nodes.find((node) => node.id === edge.from);
  const to = board.nodes.find((node) => node.id === edge.to);
  if (!from || !to) return null;
  const spot = spotBetween(from, to);
  const node = emptyNode(kind, label, spot.x, spot.y);
  const first: BoardEdge = { from: edge.from, to: node.id, branch: edge.branch ?? null };
  const second: BoardEdge = { from: node.id, to: edge.to, branch: null };
  const edges = [...board.edges.slice(0, index), first, second, ...board.edges.slice(index + 1)];
  return { board: { nodes: [...board.nodes, node], edges }, node };
}

/** Clear of the card it leaves, and clear of the card it arrives at, whichever way the wire runs. */
function spotBetween(from: BoardNode, to: BoardNode): { x: number; y: number } {
  const clear = from.posX + NODE_W + 48;
  if (to.posY > from.posY + NODE_H) {
    return { x: Math.round(Math.max(clear, to.posX)), y: Math.round((from.posY + NODE_H + to.posY) / 2) };
  }
  const roomy = to.posX - (from.posX + NODE_W) >= NODE_W + 48;
  const x = roomy ? Math.round((from.posX + NODE_W + to.posX) / 2) : clear;
  return { x, y: Math.round((from.posY + to.posY) / 2) };
}
