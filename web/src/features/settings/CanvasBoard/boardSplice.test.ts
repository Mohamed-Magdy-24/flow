import { describe, expect, it } from 'vitest';
import { spliceEdge } from './boardSplice';
import { type Board } from './boardTypes';
import { NODE_W } from './boardGeometry';

const node = (id: string, posX: number, posY = 0) => ({
  id, kind: 'approval', label: id, icon: 'approval', posX, posY,
  ownerKind: 'none' as const, ownerUserId: null, ownerRole: null, stepNo: null, config: {}, condition: null,
});

const board = (): Board => ({
  nodes: [node('a', 0), node('b', 1000)],
  edges: [{ from: 'a', to: 'b', branch: 'true' }],
});

describe('adding a card between two cards on the wire', () => {
  it('cuts the wire in two and keeps the branch on the half that leaves the first card', () => {
    const result = spliceEdge(board(), 0, 'review', 'canvas.kind.review');
    expect(result).not.toBeNull();
    const { board: next, node: added } = result!;
    expect(next.nodes.map((n) => n.id)).toEqual(['a', 'b', added.id]);
    expect(next.edges).toEqual([
      { from: 'a', to: added.id, branch: 'true' },
      { from: added.id, to: 'b', branch: null },
    ]);
    expect(added.kind).toBe('review');
    expect(added.label).toBe('canvas.kind.review');
  });

  it('places the new card on the wire, clear of both cards it now sits between', () => {
    const { board: next, node: added } = spliceEdge(board(), 0, 'approval', 'x')!;
    const [a, b] = next.nodes;
    expect(added.posX).toBeGreaterThan(a!.posX + NODE_W);
    expect(added.posX).toBeLessThan(b!.posX);
  });

  it('drops a card below when the wire runs down to the next row', () => {
    const down: Board = { nodes: [node('a', 0, 0), node('b', 0, 400)], edges: [{ from: 'a', to: 'b', branch: null }] };
    const { node: added } = spliceEdge(down, 0, 'approval', 'x')!;
    expect(added.posY).toBeGreaterThan(0);
    expect(added.posY).toBeLessThan(400);
  });

  it('refuses a wire that is not there', () => {
    expect(spliceEdge(board(), 7, 'approval', 'x')).toBeNull();
  });
});
