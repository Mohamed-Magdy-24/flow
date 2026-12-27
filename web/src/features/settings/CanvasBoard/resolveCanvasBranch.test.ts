import { describe, expect, it } from 'vitest';
import { resolveCanvasBranch } from './resolveCanvasBranch';
import type { Board, BoardNode } from './boardTypes';

const node = (id: string, kind = 'approval'): BoardNode => ({
  id, kind, label: id, icon: kind, posX: 0, posY: 0,
  ownerKind: 'none', ownerUserId: null, ownerRole: null, stepNo: null,
  config: {}, condition: null,
});
const board = (edges: Board['edges']): Board => ({ nodes: [node('a'), node('b'), node('c')], edges });
const noSides = () => null;

describe('resolveCanvasBranch', () => {
  it('takes the armed side when it is free', () => {
    expect(resolveCanvasBranch(board([]), 'a', 'true', noSides)).toEqual({ ok: true, branch: 'true' });
  });

  it('refuses an armed side that already has a wire', () => {
    const result = resolveCanvasBranch(board([{ from: 'a', to: 'b', branch: 'true' }]), 'a', 'true', noSides);
    expect(result).toEqual({ ok: false, refuseKey: 'canvas.sideTaken', side: 'true' });
  });

  it('picks the first free side for a sided node', () => {
    const sides = () => ['body', 'exit'] as const;
    expect(resolveCanvasBranch(board([{ from: 'a', to: 'b', branch: 'body' }]), 'a', null, sides))
      .toEqual({ ok: true, branch: 'exit' });
  });

  it('refuses when every side is taken', () => {
    const sides = () => ['body', 'exit'] as const;
    const full = board([
      { from: 'a', to: 'b', branch: 'body' },
      { from: 'a', to: 'c', branch: 'exit' },
    ]);
    expect(resolveCanvasBranch(full, 'a', null, sides)).toEqual({ ok: false, refuseKey: 'canvas.branchFull' });
  });

  it('falls back to true then false for approvals, then refuses', () => {
    expect(resolveCanvasBranch(board([{ from: 'a', to: 'b', branch: null }]), 'a', null, noSides))
      .toEqual({ ok: true, branch: 'true' });
    const both = board([
      { from: 'a', to: 'b', branch: 'true' },
      { from: 'a', to: 'c', branch: 'false' },
    ]);
    expect(resolveCanvasBranch(both, 'a', null, noSides)).toEqual({ ok: false, refuseKey: 'canvas.branchFull' });
  });

  it('leaves the branch null for a plain first wire', () => {
    expect(resolveCanvasBranch(board([]), 'a', null, noSides)).toEqual({ ok: true, branch: null });
  });
});
