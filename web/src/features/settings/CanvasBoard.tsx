import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, GitBranch, ListTree, Maximize2, Minimize2, Paperclip, Play, Plus, Route, Trash2, UserCheck, Workflow, Zap } from 'lucide-react';
import { Button, IconButton } from '../../design-system/components';
import { conditionFields, simulate, type SimResult } from './canvasSimulation';
import './CanvasBoard.css';

/** A node on the board: a soft card the CFO drags around and names. */
export interface BoardNode {
  id: string;
  kind: string;
  label: string;
  icon: string;
  posX: number;
  posY: number;
  ownerKind: 'account' | 'role' | 'none';
  ownerUserId: string | null;
  ownerName?: string | null;
  ownerRole: string | null;
  stepNo: number | null;
  config: Record<string, unknown>;
  condition: Record<string, unknown> | null;
  /**
   * Who the rules say can hold this stage, when the server sent it. The board shows it and links to the
   * rule; it never edits it, and a node the client invents has none.
   */
  stageGrant?: { stepId: string; roleCode: string | null; personIds: string[]; personNames: string[] } | null;
}

export interface BoardEdge {
  from: string;
  to: string;
  /**
   * Which side a link leaves its card by. A decision has two: the side taken when its condition holds
   * and the side taken otherwise. A loop has two of a different kind: the body it repeats and the exit
   * it takes afterwards. One property, because an edge leaves by one side; the board labels it from
   * the kind of the card it comes from.
   */
  branch?: string | null;
}

export interface Board {
  nodes: BoardNode[];
  edges: BoardEdge[];
}

export const NODE_W = 288;
const NODE_H = 92;
/** Distance from a card's top to its port, so links meet the card whatever its height grows to. */
const PORT_Y = 31;
const MIN_ZOOM = 0.25;
/** Fit stops here: below this a card cannot be read, and panning is better than shrinking. */
const FIT_FLOOR = 0.7;
const READABLE_ZOOM = 0.6;
const COL_STEP = 340;
const ROW_STEP = 200;
const ORIGIN_X = 40;
const ORIGIN_Y = 40;
const MAX_ZOOM = 1.6;
const MIN_W = 880;
const MIN_H = 480;

const KIND_ICON: Record<string, ReactNode> = {
  trigger: <Play size={16} />,
  approval: <UserCheck size={16} />,
  action: <Zap size={16} />,
  field_group: <ListTree size={16} />,
  attachment: <Paperclip size={16} />,
  cycle_link: <GitBranch size={16} />,
  subflow: <Workflow size={16} />,
};

export const kindIcon = (kind: string): ReactNode => KIND_ICON[kind] ?? <Circle size={16} />;

let temp = 0;
export const newId = (): string => `new-${Date.now().toString(36)}-${(temp += 1)}`;

export const emptyNode = (kind: string, label: string, posX: number, posY: number): BoardNode => ({
  id: newId(),
  kind,
  label,
  icon: kind,
  posX,
  posY,
  ownerKind: 'none',
  ownerUserId: null,
  ownerRole: null,
  stepNo: null,
  config: {},
  condition: null,
});

const initials = (value: string): string =>
  value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');

interface Props {
  board: Board;
  kinds: string[];
  onChange: (next: Board) => void;
  /** Draws the fields of the selected node; the board owns position, kind and label only. */
  inspector?: (node: BoardNode, update: (patch: Partial<BoardNode>) => void) => ReactNode;
  kindLabel: (kind: string) => string;
  /** The name shown on the card, which may be a translated key for a seeded node. */
  labelOf?: (node: BoardNode) => string;
  ownerLabel: (node: BoardNode) => string | null;
  /** Small chip under the label, such as the stage number. */
  nodeNote?: (node: BoardNode) => string | null;
  /** A refusal the page shows as it shows any other message. */
  onRefuse?: (message: string) => void;
  readOnly?: boolean;
  /**
   * The sides a link leaves a card by, per kind, in the order they are drawn. A cycle's decision has
   * two sides; an automation's condition has true and false, and its loop has a body and an exit. The
   * board is the same board either way.
   */
  sideKinds?: Record<string, readonly string[]>;
}

/**
 * The node canvas. Nodes are cards with an icon, a label, an owner and a state; edges are curved lines
 * that draw themselves in. Dragging moves a card, the out port starts a connection, Delete removes.
 */
export function CanvasBoard({ board, kinds, onChange, inspector, kindLabel, labelOf, ownerLabel, nodeNote, onRefuse, readOnly, sideKinds }: Props) {
  const { t } = useTranslation();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // A link being drawn remembers which side it left by, so a true wire cannot land as a false one
  // just because it was drawn second.
  const [pending, setPending] = useState<{ from: string; side: string | null } | null>(null);
  const pendingFrom = pending?.from ?? null;
  const [wireAt, setWireAt] = useState<{ x: number; y: number } | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<number | null>(null);
  const drag = useRef<{ id: string; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const surface = useRef<HTMLDivElement | null>(null);
  const viewport = useRef<HTMLDivElement | null>(null);
  const root = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [simInputs, setSimInputs] = useState<Record<string, string>>({});
  const [simResult, setSimResult] = useState<SimResult | null>(null);

  const selected = board.nodes.find((n) => n.id === selectedId) ?? null;

  /**
   * What a branch side says. The false side says "Otherwise"; the true side says the condition itself -
   * the amount and the comparison - because a branch with one labelled side and one silent side is half a
   * branch, and "Condition met" tells a reader nothing about what the condition is.
   */
  /** The sides a card offers as ports: what the page declared, or true/false for a card with a condition. */
  const sidesOf = useCallback(
    (node: BoardNode): readonly string[] | null => {
      const declared = sideKinds?.[node.kind];
      if (declared && declared.length > 0) return declared;
      if (node.kind === 'condition') return ['true', 'false'];
      if (node.kind === 'approval' && node.condition) return ['true', 'false'];
      // A subflow stage's sides are the linked paper's outcomes: completed, or not.
      if (node.kind === 'subflow') return ['true', 'false'];
      return null;
    },
    [sideKinds],
  );
  const sideLabel = (side: string): string => t(`canvas.side.${side}`, { defaultValue: t(`canvas.branch.${side}`, { defaultValue: side }) });
  /** Where a side's port sits on the card, so a wire leaves from the port it was drawn from. */
  const portY = (node: BoardNode, side: string | null | undefined): number => {
    const sides = sidesOf(node);
    if (!sides || !side) return PORT_Y;
    const index = sides.indexOf(side);
    return index < 0 ? PORT_Y : 22 + index * 30;
  };

  const branchLabel = (edge: BoardEdge, side: string): string => {
    const source = board.nodes.find((n) => n.id === edge.from);
    // A subflow side says what the linked paper did, not what a condition read.
    if (source?.kind === 'subflow') return t(`canvas.subflowBranch.${side}`, { defaultValue: sideLabel(side) });
    // The edge keeps its sentence ("Otherwise"); the short word belongs on the port.
    if (side !== 'true') return t(`canvas.branch.${side}`, { defaultValue: sideLabel(side) });
    // A cycle keeps its condition on the node, an automation keeps it in the card's config; either way
    // the true side is labelled with the question itself, not with the word "true".
    const raw = (source?.condition ?? source?.config?.condition) as
      | { field?: unknown; op?: unknown; cmp?: unknown; value?: unknown }
      | null
      | undefined;
    const op = typeof raw?.op === 'string' ? raw.op : typeof raw?.cmp === 'string' ? raw.cmp : null;
    if (!raw || typeof raw.field !== 'string' || !op) return sideLabel(side);
    const field = raw.field.replace(/^paper\.field\./, '').replace(/^paper\./, '');
    return t('canvas.branch.condition', {
      field: t(`canvas.field.${field}`, { defaultValue: t(`automation.field.paper.${field}`, { defaultValue: field }) }),
      op: t(`canvas.op.${op}`, { defaultValue: t(`automation.compare.${op}`, { defaultValue: op }) }),
      value: String(raw.value ?? ''),
    });
  };

  const update = useCallback(
    (id: string, patch: Partial<BoardNode>) => {
      onChange({ ...board, nodes: board.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) });
    },
    [board, onChange],
  );

  const removeNode = useCallback(
    (id: string) => {
      onChange({ nodes: board.nodes.filter((n) => n.id !== id), edges: board.edges.filter((e) => e.from !== id && e.to !== id) });
      setSelectedId((current) => (current === id ? null : current));
    },
    [board, onChange],
  );

  const removeEdge = useCallback(
    (index: number) => {
      onChange({ ...board, edges: board.edges.filter((_, i) => i !== index) });
      setSelectedEdge(null);
    },
    [board, onChange],
  );

  /**
   * Lays the path out the way a page of text wraps: the stage the paper reaches first sits first,
   * every row continues in the same direction, and the only long edge is the one that carries the
   * paper to the start of the next row. The order follows the links from the trigger; anything not
   * on that path keeps its place at the end.
   */
  const tidy = useCallback(
    (rows = 0) => {
      const { nodes, edges } = board;
      if (nodes.length === 0) return;
      const next = new Map<string, string>();
      for (const edge of edges) next.set(edge.from, edge.to);
      const incoming = new Set(edges.map((e) => e.to));
      let cursor = (nodes.find((n) => n.kind === 'trigger') ?? nodes.find((n) => !incoming.has(n.id)))?.id ?? nodes[0]!.id;
      const ordered: BoardNode[] = [];
      const seen = new Set<string>();
      while (cursor && !seen.has(cursor)) {
        seen.add(cursor);
        const node = nodes.find((n) => n.id === cursor);
        if (node) ordered.push(node);
        cursor = next.get(cursor) ?? '';
      }
      for (const node of [...nodes].sort((a, b) => a.posX - b.posX)) if (!seen.has(node.id)) ordered.push(node);
      // Rows of at most four, balanced, so a nine-stage cycle is three rows of three rather than 4/4/1.
      const perRow = rows > 0 ? rows : Math.ceil(ordered.length / Math.max(1, Math.ceil(ordered.length / 4)));
      const placed = ordered.map((node, index) => {
        const row = Math.floor(index / perRow);
        const column = index % perRow;
        // Reading order, always: the paper never travels right to left across a row.
        return { ...node, posX: ORIGIN_X + column * COL_STEP, posY: ORIGIN_Y + row * ROW_STEP };
      });
      onChange({ nodes: placed, edges });
    },
    [board, onChange],
  );

  const addNode = (kind: string) => {
    const lowest = board.nodes.reduce((max, n) => Math.max(max, n.posY), 0);
    const node = emptyNode(kind, `canvas.kind.${kind}`, 40, board.nodes.length === 0 ? 40 : lowest + 130);
    onChange({ ...board, nodes: [...board.nodes, node] });
    setSelectedId(node.id);
  };

  const arm = useCallback((from: string, side: string | null) => {
    setPending({ from, side });
    setWireAt(null);
  }, []);
  const disarm = useCallback(() => {
    setPending(null);
    setWireAt(null);
  }, []);

  const connect = (to: string) => {
    if (!pending || pending.from === to) {
      disarm();
      return;
    }
    const from = at(pending.from);
    const outgoing = board.edges.filter((e) => e.from === pending.from);
    let branch: string | null = pending.side;
    if (branch !== null) {
      // The port the wire left by is the side it lands as. A side already wired is refused, never
      // quietly re-labelled as the other side.
      if (outgoing.some((e) => e.branch === branch)) {
        onRefuse?.(t('canvas.sideTaken', { side: sideLabel(branch) }));
        disarm();
        return;
      }
    } else {
      const sides = from ? sidesOf(from) : null;
      if (sides && sides.length > 0) {
        const taken = outgoing.map((e) => e.branch ?? '');
        const free = sides.find((side) => !taken.includes(side));
        if (!free) {
          onRefuse?.(t('canvas.branchFull'));
          disarm();
          return;
        }
        branch = free;
      } else if (from?.kind === 'approval' && outgoing.length > 0) {
        const taken = outgoing.map((e) => e.branch ?? null);
        if (!taken.includes('true')) branch = 'true';
        else if (!taken.includes('false')) branch = 'false';
        else {
          onRefuse?.(t('canvas.branchFull'));
          disarm();
          return;
        }
      }
    }
    // Both sides may lead to the same next card; only the exact same link twice is a duplicate.
    if (board.edges.some((e) => e.from === pending.from && e.to === to && (e.branch ?? null) === branch)) {
      disarm();
      return;
    }
    // An edge carries a side and nothing else: the endpoint that stores a cycle accepts exactly this,
    // so what the board draws and what the server keeps cannot drift apart.
    onChange({ ...board, edges: [...board.edges, { from: pending.from, to, branch }] });
    disarm();
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        disarm();
        setSelectedEdge(null);
      }
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement | null)?.tagName ?? '');
      if (readOnly || typing) return;
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId) {
        event.preventDefault();
        removeNode(selectedId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readOnly, selectedId, removeNode, disarm]);

  const width = Math.max(MIN_W, ...board.nodes.map((n) => n.posX + NODE_W + 120));
  const height = Math.max(MIN_H, ...board.nodes.map((n) => n.posY + NODE_H + 120));
  const at = (id: string) => board.nodes.find((n) => n.id === id);

  /**
   * Where a decision's two sides meet again. The engine sends the paper down the side the condition
   * chose and both sides continue to the same next stage; if the drawn side that adds an approver has
   * no edge of its own, the canvas says so with a dashed connector instead of leaving the reader to
   * guess that the routes meet.
   */
  const rejoins: { from: string; to: string }[] = [];
  for (const node of board.nodes) {
    const sides = board.edges.filter((e) => e.from === node.id && e.branch);
    if (sides.length < 2) continue;
    const withApprover = sides.find((e) => e.branch === 'true');
    const straight = sides.find((e) => e.branch === 'false');
    if (!withApprover || !straight || withApprover.to === straight.to) continue;
    const approverNode = board.nodes.find((n) => n.id === withApprover.to);
    const straightNode = board.nodes.find((n) => n.id === straight.to);
    // Only where the sides really do meet: the approver's own next stage is the stage the other side
    // goes to. A guess drawn as a line is worse than no line.
    const meets = approverNode?.stepNo != null && straightNode?.stepNo != null && approverNode.stepNo + 1 === straightNode.stepNo;
    const continues = board.edges.some((e) => e.from === withApprover.to);
    if (meets && !continues) rejoins.push({ from: withApprover.to, to: straight.to });
  }

  // A board opens on Fit: the whole path is visible without touching the zoom, in both directions,
  // and the zoom buttons take over from there.
  const fit = useCallback(
    (whole = true, floor = whole ? FIT_FLOOR : READABLE_ZOOM) => {
      const pane = viewport.current;
      if (!pane) return;
      const byWidth = (pane.clientWidth - 8) / width;
      const byHeight = (pane.clientHeight - 8) / height;
      const ratio = whole ? Math.min(byWidth, byHeight) : byWidth;
      // The floor stops a board shrinking to nothing when it is read at a glance, but a board that clips a
      // column because of its floor is worse than a small board: with the inspector open the floor gives way.
      const next = Math.min(1, Math.max(floor, ratio));
      setZoom(Number(next.toFixed(2)));
    },
    [width, height],
  );
  useLayoutEffect(() => {
    fit(true);
    // Only when a different board is opened, not on every drag.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board.nodes.length === 0]);

  // The inspector takes a third of the width when it opens and gives it back when it closes, so the board
  // refits with it. Nobody presses Fit after selecting a card, and a board that clips its right-hand column
  // is a board that is quietly lying about how many stages the route has.
  const inspectorOpen = selectedId !== null;
  useLayoutEffect(() => {
    fit(true, MIN_ZOOM);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inspectorOpen]);

  // A test route is a reading of the board as drawn; editing the board retires the reading.
  useEffect(() => {
    setSimResult(null);
  }, [board]);

  useEffect(() => {
    const onFullscreen = () => {
      setFullscreen(document.fullscreenElement === root.current);
      // The pane just changed size; refit once the browser has laid the new size out.
      window.requestAnimationFrame(() => fit(true, MIN_ZOOM));
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, [fit]);

  // Ctrl/cmd + wheel (and a trackpad pinch, which arrives the same way) zooms the board instead of
  // the page. Plain wheel still scrolls the pane, so reading a tall cycle is unchanged.
  useEffect(() => {
    const pane = viewport.current;
    if (!pane) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((z + (event.deltaY < 0 ? 0.1 : -0.1)).toFixed(2)))));
    };
    pane.addEventListener('wheel', onWheel, { passive: false });
    return () => pane.removeEventListener('wheel', onWheel);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };

  const simFields = simOpen ? conditionFields(board) : [];
  const simNodes = new Set(simResult?.steps.map((step) => step.nodeId) ?? []);
  const simEdges = new Set(simResult?.steps.map((step) => step.edgeIndex).filter((i): i is number => i !== null) ?? []);
  const simOrder = new Map<string, number>();
  simResult?.steps.forEach((step, index) => {
    if (!simOrder.has(step.nodeId)) simOrder.set(step.nodeId, index + 1);
  });

  return (
    <div className="cboard" ref={root}>
      <div className="cboard__tools">
        {!readOnly && (
          <>
            <span className="cboard__toolsLabel">{t('canvas.add')}</span>
            {kinds.map((kind) => (
              <Button key={kind} variant="secondary" size="sm" onClick={() => addNode(kind)}>
                <Plus size={14} />
                {kindLabel(kind)}
              </Button>
            ))}
          </>
        )}
        <Button variant={simOpen ? 'primary' : 'secondary'} size="sm" aria-pressed={simOpen} onClick={() => setSimOpen((open) => !open)}>
          <Route size={14} />
          {t('canvas.testRun')}
        </Button>
        <span className="cboard__zoom">
          <button type="button" aria-label={t('canvas.zoomOut')} title={t('canvas.zoomOut')} onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - 0.1).toFixed(2))))}>
            −
          </button>
          <span className="cboard__zoomValue" title={t('canvas.zoomHint')}>{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label={t('canvas.zoomIn')} title={t('canvas.zoomIn')} onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + 0.1).toFixed(2))))}>
            +
          </button>
          <button type="button" className="cboard__fit" onClick={() => fit(true)}>
            {t('canvas.fit')}
          </button>
          {!readOnly && (
            <button type="button" className="cboard__fit" onClick={() => { tidy(); setZoom(1); }}>
              {t('canvas.tidy')}
            </button>
          )}
          <button
            type="button"
            className="cboard__fit cboard__fullscreen"
            aria-label={fullscreen ? t('canvas.exitFullscreen') : t('canvas.fullscreen')}
            title={fullscreen ? t('canvas.exitFullscreen') : t('canvas.fullscreen')}
            aria-pressed={fullscreen}
            onClick={toggleFullscreen}
          >
            {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </span>
        {pending && (
          <span className="cboard__pending">
            {pending.side ? t('canvas.connectHintSide', { side: sideLabel(pending.side) }) : t('canvas.connectHint')}
            <button type="button" className="cboard__cancel" onClick={disarm}>
              {t('canvas.cancelConnect')}
            </button>
          </span>
        )}
      </div>

      {simOpen && (
        <div className="cboard__sim" role="region" aria-label={t('canvas.testRun')}>
          <p className="cboard__simHint">{t('canvas.testRunHint')}</p>
          {simFields.length > 0 && (
            <div className="cboard__simFields">
              {simFields.map((field) => (
                <label key={field} className="cboard__simField">
                  <span>{t(`canvas.field.${field.replace(/^paper\.field\./, '').replace(/^paper\./, '')}`, { defaultValue: field })}</span>
                  <input
                    className="field__control"
                    value={simInputs[field] ?? ''}
                    placeholder={field}
                    onChange={(e) => setSimInputs((current) => ({ ...current, [field]: e.target.value }))}
                  />
                </label>
              ))}
            </div>
          )}
          <div className="cboard__simActions">
            <Button variant="primary" size="sm" disabled={board.nodes.length === 0} onClick={() => setSimResult(simulate(board, simInputs))}>
              <Play size={14} />
              {t('canvas.testRunGo')}
            </Button>
            {simResult && (
              <Button variant="ghost" size="sm" onClick={() => setSimResult(null)}>
                {t('canvas.testRunClear')}
              </Button>
            )}
          </div>
          {simResult && (
            <div className="cboard__simResult" aria-live="polite">
              <ol className="cboard__simPath">
                {simResult.steps.map((step, index) => {
                  const node = at(step.nodeId);
                  return (
                    <li key={`${step.nodeId}-${index}`} className="cboard__simStep">
                      <span className="cboard__simStepName">{node ? (labelOf ? labelOf(node) : node.label) : step.nodeId}</span>
                      {step.side && <span className="cboard__simSide">{sideLabel(step.side)}</span>}
                    </li>
                  );
                })}
              </ol>
              <p className="cboard__simStop">
                {simResult.stop === 'missing-side' && simResult.missingSide
                  ? t('canvas.testRunStop.missing-side', { side: sideLabel(simResult.missingSide) })
                  : t(`canvas.testRunStop.${simResult.stop}`)}
              </p>
            </div>
          )}
        </div>
      )}

      <div className="cboard__split">
        <div className="cboard__viewport" ref={viewport}>
        <div className="cboard__frame" style={{ width: width * zoom, height: height * zoom }}>
        <div
          className={`cboard__surface${pendingFrom ? ' cboard__surface--linking' : ''}`}
          ref={surface}
          style={{ width, height, transform: `scale(${zoom})` }}
          onPointerDown={(e) => {
            if (e.target === surface.current) {
              setSelectedId(null);
              setSelectedEdge(null);
              // Pressing empty board cancels a link that is being drawn.
              disarm();
            }
          }}
          onPointerMove={(e) => {
            if (!pending) return;
            const rect = surface.current?.getBoundingClientRect();
            if (!rect) return;
            // The wire follows the hand: from the port it left by to wherever the pointer is now,
            // in board coordinates, so what is seen while dragging is the link that will land.
            setWireAt({ x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom });
          }}
        >
          <svg className="cboard__edges" width={width} height={height} aria-hidden="true">
            <defs>
              <marker id="cboard-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" className="cboard__arrowhead" />
              </marker>
            </defs>
            {board.edges.map((edge, index) => {
              const from = at(edge.from);
              const to = at(edge.to);
              if (!from || !to) return null;
              const x1 = from.posX + NODE_W;
              const y1 = from.posY + portY(from, edge.branch);
              const x2 = to.posX;
              const y2 = to.posY + PORT_Y;
              // The wrap edge - the one that carries the paper from the end of a row to the start of the
              // next - is routed like a wiring diagram: out to the right, down through the gap between the
              // rows, back to the left, and into the target. Drawn as a curve it cut across the whole
              // picture and pulled the eye off the route. In-row edges stay straight.
              const wrap = to.posY > from.posY + NODE_H;
              const bend = Math.max(40, Math.abs(x2 - x1) / 2);
              const gapY = (from.posY + NODE_H + to.posY) / 2;
              // A wrap edge is short and local: it leaves the bottom of the last card of the row, crosses
              // the gap between the rows, and comes down into the top of the first card of the next row.
              // Routed across the whole board it read as a frame around the picture, not a connector.
              const wrapX1 = from.posX + NODE_W / 2;
              const wrapX2 = to.posX + NODE_W / 2;
              const wrapY1 = from.posY + NODE_H;
              // The wrap edge lands on the card's top edge rather than ten pixels above it: a short gap
              // between an arrowhead and the card it points at reads as an unfinished connector, and the
              // marker's own body already sits outside the card so nothing is hidden under it.
              const wrapY2 = to.posY;
              // The two sides of a branch are drawn as two sides: one labelled for each outcome, so the
              // person wiring the cycle can see which way a paper goes without opening anything.
              const side = edge.branch ?? null;
              // A branch that skips the cards in between bows over the row. Running it parallel to the
              // chain was the one arrangement a reader cannot parse: two straight lines between the same
              // pair of cards look like the normal path drawn twice.
              const bypass = side !== null && !wrap && Math.abs(to.posY - from.posY) < NODE_H;
              const lift = 58;
              const d = bypass
                ? `M ${x1} ${y1} C ${x1 + bend} ${y1 - lift}, ${x2 - bend} ${y2 - lift}, ${x2} ${y2}`
                : wrap
                  ? `M ${wrapX1} ${wrapY1} V ${gapY} H ${wrapX2} V ${wrapY2}`
                  : `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
              return (
                <g key={`${edge.from}-${edge.to}-${index}`}>
                  <path
                    d={d}
                    pathLength={1}
                    className={`cboard__edge${side ? ` cboard__edge--${side}` : ''}${selectedEdge === index ? ' cboard__edge--active' : ''}${simEdges.has(index) ? ' cboard__edge--simulated' : ''}`}
                    markerEnd="url(#cboard-arrow)"
                    onClick={() => setSelectedEdge(index)}
                  />
                  {/* No pathLength here: the travelling dash is measured in pixels, so it looks the same on
                      a short edge and a long one. */}
                  <path d={d} className={`cboard__pulse${side === 'false' ? ' cboard__pulse--back' : ''}`} />
                  {side && (
                    <text
                      className={`cboard__branch cboard__branch--${side === 'false' ? 'false' : 'true'}`}
                      x={(x1 + x2) / 2}
                      y={wrap ? gapY - 8 : (y1 + y2) / 2 - 6}
                      textAnchor="middle"
                    >
                      {branchLabel(edge, side)}
                    </text>
                  )}
                </g>
              );
            })}
            {rejoins.map((r) => {
              const from = at(r.from);
              const to = at(r.to);
              if (!from || !to) return null;
              const x1 = from.posX + NODE_W;
              const y1 = from.posY + PORT_Y;
              const x2 = to.posX;
              const y2 = to.posY + PORT_Y;
              const bend = Math.max(40, Math.abs(x2 - x1) / 2);
              return (
                <g key={`rejoin-${r.from}-${r.to}`}>
                  <path
                    d={`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`}
                    className="cboard__edge cboard__edge--rejoin"
                    markerEnd="url(#cboard-arrow)"
                  />
                  <path d={`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`} className="cboard__pulse" />
                  <text className="cboard__branch" x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} textAnchor="middle">
                    {t('canvas.rejoin')}
                  </text>
                </g>
              );
            })}
            {pending &&
              wireAt &&
              (() => {
                const from = at(pending.from);
                if (!from) return null;
                const x1 = from.posX + NODE_W;
                const y1 = from.posY + portY(from, pending.side);
                const bend = Math.max(40, Math.abs(wireAt.x - x1) / 2);
                return (
                  <g className="cboard__wireGroup">
                    <path
                      d={`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${wireAt.x - bend} ${wireAt.y}, ${wireAt.x} ${wireAt.y}`}
                      className={`cboard__wire${pending.side ? ` cboard__wire--${pending.side}` : ''}`}
                      markerEnd="url(#cboard-arrow)"
                    />
                    <circle cx={wireAt.x} cy={wireAt.y} r={5} className="cboard__wireEnd" />
                    {pending.side && (
                      <text className="cboard__branch" x={(x1 + wireAt.x) / 2} y={(y1 + wireAt.y) / 2 - 8} textAnchor="middle">
                        {sideLabel(pending.side)}
                      </text>
                    )}
                  </g>
                );
              })()}
          </svg>

          {board.nodes.map((node) => {
            const owner = ownerLabel(node);
            const label = labelOf ? labelOf(node) : node.label;
            const note = nodeNote?.(node) ?? null;
            return (
              <div
                key={node.id}
                className={`cboard__node cboard__node--${node.kind}${selectedId === node.id ? ' is-selected' : ''}${
                  pendingFrom === node.id ? ' is-source' : ''
                }${simNodes.has(node.id) ? ' is-simulated' : ''}`}
                style={{ transform: `translate3d(${node.posX}px, ${node.posY}px, 0)` }}
                role="button"
                tabIndex={0}
                aria-label={label}
                onPointerDown={(e) => {
                  if (readOnly) return;
                  // A press on the port or the delete button is that control's, not a drag of the card.
                  if ((e.target as HTMLElement).closest('button')) return;
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  drag.current = { id: node.id, startX: e.clientX, startY: e.clientY, originX: node.posX, originY: node.posY };
                }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (!d || d.id !== node.id) return;
                  update(node.id, {
                    posX: Math.round(d.originX + (e.clientX - d.startX) / zoom),
                    posY: Math.round(d.originY + (e.clientY - d.startY) / zoom),
                  });
                }}
                onPointerUp={() => {
                  drag.current = null;
                  // A link dragged out of a card's port lands on the card it is released over.
                  if (pendingFrom && pendingFrom !== node.id) connect(node.id);
                }}
                onClick={() => {
                  if (pendingFrom && pendingFrom !== node.id) {
                    connect(node.id);
                    return;
                  }
                  setSelectedId(node.id);
                  setSelectedEdge(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(node.id);
                  }
                }}
              >
                {simOrder.has(node.id) && (
                  <span className="cboard__simOrder" aria-hidden="true">
                    {simOrder.get(node.id)}
                  </span>
                )}
                <span className="cboard__icon">{kindIcon(node.kind)}</span>
                <span className="cboard__body">
                  <span className="cboard__label">{label}</span>
                  <span className="cboard__meta">
                    {owner && (
                      <>
                        <span className="cboard__avatar" aria-hidden="true">{initials(owner)}</span>
                        <span className="cboard__owner">{owner}</span>
                      </>
                    )}
                    {note && <span className="cboard__note">{note}</span>}
                  </span>
                </span>
                {!readOnly && (
                  <>
                    {(() => {
                      const sides = sidesOf(node);
                      // A card with sides offers a port per side, labelled, so the true wire and the
                      // false wire are chosen at the port - not inferred from which was drawn first.
                      const offered: (string | null)[] = sides ? [...sides] : [null];
                      return offered.map((side) => {
                        const taken = side !== null && board.edges.some((e) => e.from === node.id && e.branch === side);
                        const name = side ? t('canvas.connectSide', { side: sideLabel(side) }) : t('canvas.connect');
                        return (
                          <button
                            key={side ?? 'out'}
                            type="button"
                            data-side={side ?? undefined}
                            className={`cboard__port cboard__port--out${side ? ` cboard__port--side cboard__port--${side}` : ''}${taken ? ' is-taken' : ''}${
                              pending?.from === node.id && pending.side === side ? ' is-armed' : ''
                            }`}
                            style={side ? { top: portY(node, side) - 7 } : undefined}
                            aria-label={name}
                            title={taken && side ? t('canvas.sideTaken', { side: sideLabel(side) }) : name}
                            // Pressing the port arms the link, so a drag that ends on another card connects the
                            // two, and a click here followed by a click there does the same.
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              arm(node.id, side);
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!(pending?.from === node.id && pending.side === side)) arm(node.id, side);
                            }}
                          >
                            {side && <span className="cboard__portLabel">{sideLabel(side)}</span>}
                          </button>
                        );
                      });
                    })()}
                    <button
                      type="button"
                      className="cboard__remove"
                      aria-label={t('canvas.delete')}
                      title={t('canvas.delete')}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeNode(node.id);
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </>
                )}
              </div>
            );
          })}

          {board.nodes.length === 0 && <p className="cboard__empty">{t('canvas.empty')}</p>}
        </div>
        </div>
        </div>

        {selected && (
          <aside className="cboard__inspector">
            <div className="cboard__inspectorHead">
              <span className="cboard__icon">{kindIcon(selected.kind)}</span>
              <div>
                <p className="cboard__inspectorKind">{kindLabel(selected.kind)}</p>
                <p className="cboard__inspectorTitle">{labelOf ? labelOf(selected) : selected.label}</p>
              </div>
              {!readOnly && (
                <IconButton label={t('canvas.delete')} onClick={() => removeNode(selected.id)}>
                  <Trash2 size={14} />
                </IconButton>
              )}
            </div>
            {inspector?.(selected, (patch) => update(selected.id, patch))}
            {selectedEdge !== null && !readOnly && (
              <Button variant="ghost" size="sm" onClick={() => removeEdge(selectedEdge)}>
                {t('canvas.deleteEdge')}
              </Button>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
