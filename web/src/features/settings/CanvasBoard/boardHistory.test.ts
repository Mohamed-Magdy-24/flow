import { describe, expect, it } from 'vitest';
import { emptyHistory, recordBoard, redoBoard, undoBoard } from './boardHistory';
import type { Board } from './boardTypes';

const board = (label: string, nodes = 1): Board => ({
  nodes: Array.from({ length: nodes }, (_, i) => ({
    id: `n${i}`, kind: 'approval', label, icon: 'check', posX: i, posY: 0,
    ownerKind: 'role', ownerUserId: null, ownerRole: 'cfo', stepNo: i + 1, config: {}, condition: null,
  })),
  edges: [],
});

describe('canvas undo/redo (#5)', () => {
  it('undoes and redoes a structural change', () => {
    const a = board('a');
    const b = board('a', 2);
    const history = recordBoard(emptyHistory(), a, b, 1000);
    const undone = undoBoard(history, b);
    expect(undone.board).toEqual(a);
    const redone = redoBoard(undone.history, undone.board!);
    expect(redone.board).toEqual(b);
  });
  it('coalesces a drag stream into one step', () => {
    const a = board('a');
    let history = recordBoard(emptyHistory(), a, board('b'), 1000);
    history = recordBoard(history, board('b'), board('c'), 1100);
    history = recordBoard(history, board('c'), board('d'), 1200);
    expect(history.past).toEqual([a]);
    expect(undoBoard(history, board('d')).board).toEqual(a);
  });
  it('a new change clears the redo stack and empty stacks are inert', () => {
    const a = board('a');
    const history = recordBoard(emptyHistory(), a, board('a', 2), 1000);
    const undone = undoBoard(history, board('a', 2));
    const branched = recordBoard(undone.history, a, board('a', 3), 5000);
    expect(branched.future).toEqual([]);
    expect(undoBoard(emptyHistory(), a).board).toBeNull();
    expect(redoBoard(emptyHistory(), a).board).toBeNull();
  });
});
