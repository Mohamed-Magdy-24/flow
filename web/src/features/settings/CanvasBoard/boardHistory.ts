import type { Board } from './boardTypes';

/**
 * Undo / redo for the canvas (#5): a bounded stack of whole boards. A board is small (at most
 * 80 cards), so snapshots are honest and simple — no inverse-operation bookkeeping that can
 * drift from what the manager actually drew. Dragging emits a stream of boards; those coalesce
 * into one history step, while a structural change (card or wire added/removed) always steps.
 */
export interface BoardHistory {
  past: Board[];
  future: Board[];
  lastPushAt: number;
}

export const emptyHistory = (): BoardHistory => ({ past: [], future: [], lastPushAt: 0 });
const LIMIT = 50;
const COALESCE_MS = 600;

const structural = (a: Board, b: Board): boolean =>
  a.nodes.length !== b.nodes.length || a.edges.length !== b.edges.length;

export function recordBoard(history: BoardHistory, before: Board, after: Board, now: number): BoardHistory {
  if (JSON.stringify(before) === JSON.stringify(after)) return history;
  if (!structural(before, after) && now - history.lastPushAt < COALESCE_MS && history.past.length > 0) {
    return { ...history, future: [] };
  }
  return {
    past: [...history.past.slice(-(LIMIT - 1)), before],
    future: [],
    lastPushAt: now,
  };
}

export function undoBoard(history: BoardHistory, current: Board): { history: BoardHistory; board: Board | null } {
  const previous = history.past[history.past.length - 1];
  if (!previous) return { history, board: null };
  return {
    history: { past: history.past.slice(0, -1), future: [current, ...history.future], lastPushAt: 0 },
    board: previous,
  };
}

export function redoBoard(history: BoardHistory, current: Board): { history: BoardHistory; board: Board | null } {
  const next = history.future[0];
  if (!next) return { history, board: null };
  return {
    history: { past: [...history.past, current], future: history.future.slice(1), lastPushAt: 0 },
    board: next,
  };
}
