import { useCallback, useEffect, useRef } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { type Board, type BoardEdge, type BoardNode, type Props } from './boardTypes';
import { NODE_W, NODE_H, PORT_Y, MIN_W, MIN_H } from './boardGeometry';
import { conditionFields, type SimResult } from '.././canvasSimulation';
import { useCanvasLinkActions, useCanvasNodeActions } from './useCanvasActions';
import { useCanvasBoardChrome } from './useCanvasBoardChrome';
import { emptyHistory, recordBoard, redoBoard, undoBoard, type BoardHistory } from './boardHistory';

export function useCanvasSides(sideKinds?: { [kind: string]: readonly string[] }) {
  const { t } = useTranslation();
  const sidesOf = useCallback(
    (node: BoardNode): readonly string[] | null => {
      const declared = sideKinds?.[node.kind];
      if (declared && declared.length > 0) return declared;
      if (node.kind === 'condition') return ['true', 'false'];
      if (node.kind === 'approval' && node.condition) return ['true', 'false'];
      if (node.kind === 'subflow') return ['true', 'false'];
      return null;
    },
    [sideKinds],
  );
  const sideLabel = (side: string): string =>
    t(`canvas.side.${side}`, { defaultValue: t(`canvas.branch.${side}`, { defaultValue: side }) });
  const portY = (node: BoardNode, side: string | null | undefined): number => {
    const sides = sidesOf(node);
    if (!sides || !side) return PORT_Y;
    const index = sides.indexOf(side);
    return index < 0 ? PORT_Y : 22 + index * 30;
  };
  const branchLabel = (board: Board, edge: BoardEdge, side: string): string => {
    const source = board.nodes.find((node) => node.id === edge.from);
    if (source?.kind === 'subflow') return t(`canvas.subflowBranch.${side}`, { defaultValue: sideLabel(side) });
    if (side !== 'true') return t(`canvas.branch.${side}`, { defaultValue: sideLabel(side) });
    const raw = (source?.condition ?? source?.config?.condition) as
      | { field?: unknown; op?: unknown; cmp?: unknown; value?: unknown } | null | undefined;
    const op = typeof raw?.op === 'string' ? raw.op : typeof raw?.cmp === 'string' ? raw.cmp : null;
    if (!raw || typeof raw.field !== 'string' || !op) return sideLabel(side);
    const field = raw.field.replace(/^paper\.field\./, '').replace(/^paper\./, '');
    return t('canvas.branch.condition', {
      field: t(`canvas.field.${field}`, { defaultValue: t(`automation.field.paper.${field}`, { defaultValue: field }) }),
      op: t(`canvas.op.${op}`, { defaultValue: t(`automation.compare.${op}`, { defaultValue: op }) }),
      value: String(raw.value ?? ''),
    });
  };
  return { sidesOf, sideLabel, portY, branchLabel };
}

export function useCanvasKeyboard(
  readOnly: boolean,
  selectedId: string | null,
  removeNode: (id: string) => void,
  disarm: () => void,
  setSelectedEdge: (value: number | null) => void,
  undo?: () => void,
  redo?: () => void,
) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        disarm();
        setSelectedEdge(null);
      }
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement | null)?.tagName ?? '');
      if (readOnly || typing) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo?.(); else undo?.();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo?.();
        return;
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId) {
        event.preventDefault();
        removeNode(selectedId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readOnly, selectedId, removeNode, disarm, setSelectedEdge, undo, redo]);
}

export function getCanvasDimensions(board: Board) {
  const width = Math.max(MIN_W, ...board.nodes.map((node) => node.posX + NODE_W + 120));
  const height = Math.max(MIN_H, ...board.nodes.map((node) => node.posY + NODE_H + 120));
  return { width, height };
}

export function getCanvasRejoins(board: Board): { from: string; to: string }[] {
  const rejoins: { from: string; to: string }[] = [];
  for (const node of board.nodes) {
    const sides = board.edges.filter((edge) => edge.from === node.id && edge.branch);
    if (sides.length < 2) continue;
    const withApprover = sides.find((edge) => edge.branch === 'true');
    const straight = sides.find((edge) => edge.branch === 'false');
    if (!withApprover || !straight || withApprover.to === straight.to) continue;
    const approverNode = board.nodes.find((item) => item.id === withApprover.to);
    const straightNode = board.nodes.find((item) => item.id === straight.to);
    const meets = approverNode?.stepNo != null && straightNode?.stepNo != null && approverNode.stepNo + 1 === straightNode.stepNo;
    const continues = board.edges.some((edge) => edge.from === withApprover.to);
    if (meets && !continues) rejoins.push({ from: withApprover.to, to: straight.to });
  }
  return rejoins;
}

interface CanvasBoardView {
  selectedEdge: number | null; simOpen: boolean; simInputs: { [key: string]: string };
  simResult: SimResult | null; history: BoardHistory;
}

export function useCanvasBoardController(props: Props) {
  const { board, onChange, onRefuse, readOnly, sideKinds } = props;
  const { state, setter } = useViewModelState<CanvasBoardView>(() => ({
    selectedEdge: null, simOpen: false, simInputs: {}, simResult: null, history: emptyHistory(),
  }));
  const { selectedEdge, simOpen, simInputs, simResult, history } = state;
  const setSelectedEdge = setter('selectedEdge'); const setSimOpen = setter('simOpen');
  const setSimInputs = setter('simInputs'); const setSimResult = setter('simResult');
  const setHistory = setter('history');
  const boardRef = useRef(board);
  boardRef.current = board;
  const historyRef = useRef(history);
  historyRef.current = history;
  const change = useCallback((next: Board) => {
    setHistory((h) => recordBoard(h, boardRef.current, next, Date.now()));
    onChange(next);
  }, [onChange, setHistory]);
  const undo = useCallback(() => {
    const result = undoBoard(historyRef.current, boardRef.current);
    if (result.board) { setHistory(result.history); onChange(result.board); }
  }, [onChange, setHistory]);
  const redo = useCallback(() => {
    const result = redoBoard(historyRef.current, boardRef.current);
    if (result.board) { setHistory(result.history); onChange(result.board); }
  }, [onChange, setHistory]);
  const nodeActions = useCanvasNodeActions(board, change, setSelectedEdge);
  const sides = useCanvasSides(sideKinds);
  const dimensions = getCanvasDimensions(board);
  const chrome = useCanvasBoardChrome(board, nodeActions.selectedId, dimensions.width, dimensions.height);
  const links = useCanvasLinkActions(
    board, change, onRefuse, sides.sidesOf, sides.sideLabel,
    nodeActions.setSelectedId, setSelectedEdge, chrome.zoom,
  );
  useCanvasKeyboard(readOnly ?? false, nodeActions.selectedId, nodeActions.removeNode, links.disarm, setSelectedEdge, undo, redo);
  useEffect(() => setSimResult(null), [board, setSimResult]);
  const simFields = simOpen ? conditionFields(board) : [];
  const simNodes = new Set(simResult?.steps.map((step) => step.nodeId) ?? []);
  const simEdges = new Set(simResult?.steps.map((step) => step.edgeIndex).filter((index): index is number => index !== null) ?? []);
  const simOrder = new Map<string, number>();
  simResult?.steps.forEach((step, index) => {
    if (!simOrder.has(step.nodeId)) simOrder.set(step.nodeId, index + 1);
  });
  const rejoins = getCanvasRejoins(board);
  return {
    selectedEdge, setSelectedEdge, simOpen, setSimOpen, simInputs, setSimInputs, simResult, setSimResult,
    nodeActions, sides, dimensions, chrome, links, simFields, simNodes, simEdges, simOrder, rejoins,
    undo, redo, canUndo: history.past.length > 0, canRedo: history.future.length > 0,
  };
}
