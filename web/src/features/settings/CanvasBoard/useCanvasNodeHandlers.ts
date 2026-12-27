import type { MutableRefObject, PointerEvent as ReactPointerEvent } from 'react';
import type { BoardNode } from './boardTypes';

interface CanvasNodeHandlersInput {
  node: BoardNode;
  readOnly?: boolean;
  pendingFrom: string | null;
  zoom: number;
  drag: MutableRefObject<{ id: string; startX: number; startY: number; originX: number; originY: number } | null>;
  update: (id: string, patch: Partial<BoardNode>) => void;
  connect: (to: string) => void;
  setSelectedId: (value: string | null) => void;
  setSelectedEdge: (value: number | null) => void;
}

/** Pointer/keyboard interaction for one canvas node; rendering stays in CanvasBoardNode. */
export function useCanvasNodeHandlers({ node, readOnly, pendingFrom, zoom, drag, update, connect, setSelectedId, setSelectedEdge }: CanvasNodeHandlersInput) {
  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (readOnly) return;
    if ((event.target as HTMLElement).closest('button')) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { id: node.id, startX: event.clientX, startY: event.clientY, originX: node.posX, originY: node.posY };
  };
  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== node.id) return;
    update(node.id, {
      posX: Math.round(current.originX + (event.clientX - current.startX) / zoom),
      posY: Math.round(current.originY + (event.clientY - current.startY) / zoom),
    });
  };
  const handlePointerUp = () => {
    drag.current = null;
    if (pendingFrom && pendingFrom !== node.id) connect(node.id);
  };
  const handleClick = () => {
    if (pendingFrom && pendingFrom !== node.id) {
      connect(node.id);
      return;
    }
    setSelectedId(node.id);
    setSelectedEdge(null);
  };
  return { handlePointerDown, handlePointerMove, handlePointerUp, handleClick };
}
