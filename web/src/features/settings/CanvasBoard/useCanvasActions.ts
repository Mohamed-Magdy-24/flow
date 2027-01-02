import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { type Board, type BoardNode } from './boardTypes';
import { COL_STEP, ROW_STEP, ORIGIN_X, ORIGIN_Y } from './boardGeometry';
import { emptyNode } from './boardNodeHelpers';
import { resolveCanvasBranch } from './resolveCanvasBranch';
import { spliceEdge } from './boardSplice';

export function useCanvasNodeActions(
  board: Board,
  onChange: (next: Board) => void,
  setSelectedEdge: (value: number | null) => void,
) {
  const { state: nodeView, setter: nodeSetter } = useViewModelState<{ selectedId: string | null }>({ selectedId: null });
  const { selectedId } = nodeView; const setSelectedId = nodeSetter('selectedId');
  const drag = useRef<{ id: string; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const selected = board.nodes.find((node) => node.id === selectedId) ?? null;
  const update = useCallback(
    (id: string, patch: Partial<BoardNode>) => {
      onChange({ ...board, nodes: board.nodes.map((node) => (node.id === id ? { ...node, ...patch } : node)) });
    },
    [board, onChange],
  );
  const removeNode = useCallback(
    (id: string) => {
      onChange({ nodes: board.nodes.filter((node) => node.id !== id), edges: board.edges.filter((edge) => edge.from !== id && edge.to !== id) });
      setSelectedId((current) => (current === id ? null : current));
    },
    [board, onChange, setSelectedId],
  );
  const removeEdge = useCallback(
    (index: number) => {
      onChange({ ...board, edges: board.edges.filter((_, edgeIndex) => edgeIndex !== index) });
      setSelectedEdge(null);
    },
    [board, onChange, setSelectedEdge],
  );
  const tidy = useCallback(
    (rows = 0) => {
      const { nodes, edges } = board;
      if (nodes.length === 0) return;
      const next = new Map<string, string>();
      for (const edge of edges) next.set(edge.from, edge.to);
      const incoming = new Set(edges.map((edge) => edge.to));
      let cursor = (nodes.find((node) => node.kind === 'trigger') ?? nodes.find((node) => !incoming.has(node.id)))?.id ?? nodes[0]!.id;
      const ordered: BoardNode[] = [];
      const seen = new Set<string>();
      while (cursor && !seen.has(cursor)) {
        seen.add(cursor);
        const node = nodes.find((item) => item.id === cursor);
        if (node) ordered.push(node);
        cursor = next.get(cursor) ?? '';
      }
      for (const node of [...nodes].sort((a, b) => a.posX - b.posX)) if (!seen.has(node.id)) ordered.push(node);
      const perRow = rows > 0 ? rows : Math.ceil(ordered.length / Math.max(1, Math.ceil(ordered.length / 4)));
      const placed = ordered.map((node, index) => ({
        ...node,
        posX: ORIGIN_X + (index % perRow) * COL_STEP,
        posY: ORIGIN_Y + Math.floor(index / perRow) * ROW_STEP,
      }));
      onChange({ nodes: placed, edges });
    },
    [board, onChange],
  );
  const addNode = (kind: string) => {
    const lowest = board.nodes.reduce((max, node) => Math.max(max, node.posY), 0);
    const node = emptyNode(kind, `canvas.kind.${kind}`, 40, board.nodes.length === 0 ? 40 : lowest + 130);
    onChange({ ...board, nodes: [...board.nodes, node] });
    setSelectedId(node.id);
  };
  const insertOnEdge = useCallback(
    (index: number, kind: string, label: string) => {
      const spliced = spliceEdge(board, index, kind, label);
      if (!spliced) return;
      onChange(spliced.board);
      setSelectedId(spliced.node.id);
      setSelectedEdge(null);
    },
    [board, onChange, setSelectedEdge, setSelectedId],
  );
  return { selectedId, setSelectedId, selected, drag, update, removeNode, removeEdge, tidy, addNode, insertOnEdge };
}

export function useCanvasLinkActions(
  board: Board,
  onChange: (next: Board) => void,
  onRefuse: ((message: string) => void) | undefined,
  sidesOf: (node: BoardNode) => readonly string[] | null,
  sideLabel: (side: string) => string,
  setSelectedId: (value: string | null) => void,
  setSelectedEdge: (value: number | null) => void,
  zoom: number,
) {
  const { t } = useTranslation();
  const { state: linkView, patch: patchLink, setter: linkSetter } = useViewModelState<{
    pending: { from: string; side: string | null } | null; wireAt: { x: number; y: number } | null;
  }>({ pending: null, wireAt: null });
  const { pending, wireAt } = linkView;
  const setWireAt = linkSetter('wireAt');
  const surface = useRef<HTMLDivElement | null>(null);
  const pendingFrom = pending?.from ?? null;
  const arm = useCallback((from: string, side: string | null) => {
    patchLink({ pending: { from, side }, wireAt: null });
  }, [patchLink]);
  const disarm = useCallback(() => {
    patchLink({ pending: null, wireAt: null });
  }, [patchLink]);
  const at = (id: string) => board.nodes.find((node) => node.id === id);
  const connect = (to: string) => {
    if (!pending || pending.from === to) {
      disarm();
      return;
    }
    const resolved = resolveCanvasBranch(board, pending.from, pending.side, sidesOf);
    if (!resolved.ok) {
      onRefuse?.(resolved.side ? t(resolved.refuseKey, { side: sideLabel(resolved.side) }) : t(resolved.refuseKey));
      disarm();
      return;
    }
    const branch = resolved.branch;
    if (board.edges.some((edge) => edge.from === pending.from && edge.to === to && (edge.branch ?? null) === branch)) {
      disarm();
      return;
    }
    onChange({ ...board, edges: [...board.edges, { from: pending.from, to, branch }] });
    disarm();
  };
  const handleSurfacePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.target === surface.current) {
      setSelectedId(null);
      setSelectedEdge(null);
      disarm();
    }
  };
  const handleSurfacePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pending) return;
    const rect = surface.current?.getBoundingClientRect();
    if (!rect) return;
    setWireAt({ x: (event.clientX - rect.left) / zoom, y: (event.clientY - rect.top) / zoom });
  };
  return {
    pending, wireAt, surface, pendingFrom, arm, disarm, connect, at,
    handleSurfacePointerDown, handleSurfacePointerMove,
  };
}
