import type { MutableRefObject, PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import type { Board } from './part_2';
import type { BoardEdge } from './part_1';
import type { BoardNode } from './part_0';
import { kindIcon } from './part_17';
import { initials } from './part_21';

interface CanvasBoardNodeProps {
  node: BoardNode;
  board: Board;
  readOnly?: boolean;
  selectedId: string | null;
  setSelectedId: (value: string | null) => void;
  setSelectedEdge: (value: number | null) => void;
  pendingFrom: string | null;
  pending: { from: string; side: string | null } | null;
  simNodes: Set<string>;
  simOrder: Map<string, number>;
  zoom: number;
  drag: MutableRefObject<{ id: string; startX: number; startY: number; originX: number; originY: number } | null>;
  update: (id: string, patch: Partial<BoardNode>) => void;
  removeNode: (id: string) => void;
  connect: (to: string) => void;
  arm: (from: string, side: string | null) => void;
  sidesOf: (node: BoardNode) => readonly string[] | null;
  portY: (node: BoardNode, side: string | null | undefined) => number;
  sideLabel: (side: string) => string;
  ownerLabel: (node: BoardNode) => string | null;
  labelOf?: (node: BoardNode) => string;
  nodeNote?: (node: BoardNode) => string | null;
}

export function CanvasBoardNode(props: CanvasBoardNodeProps) {
  const { t } = useTranslation();
  const {
    node, board, readOnly, selectedId, setSelectedId, setSelectedEdge, pendingFrom, pending,
    simNodes, simOrder, zoom, drag, update, removeNode, connect, arm, sidesOf, portY,
    sideLabel, ownerLabel, labelOf, nodeNote,
  } = props;
  const owner = ownerLabel(node);
  const label = labelOf ? labelOf(node) : node.label;
  const note = nodeNote?.(node) ?? null;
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
  return (
    <div
      key={node.id}
      className={`cboard__node cboard__node--${node.kind}${selectedId === node.id ? ' is-selected' : ''}${pendingFrom === node.id ? ' is-source' : ''}${simNodes.has(node.id) ? ' is-simulated' : ''}`}
      style={{ transform: `translate3d(${node.posX}px, ${node.posY}px, 0)` }}
      role="button"
      tabIndex={0}
      aria-label={label}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onClick={handleClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setSelectedId(node.id);
        }
      }}
    >
      {simOrder.has(node.id) && <span className="cboard__simOrder" aria-hidden="true">{simOrder.get(node.id)}</span>}
      <span className="cboard__icon">{kindIcon(node.kind)}</span>
      <span className="cboard__body">
        <span className="cboard__label">{label}</span>
        <span className="cboard__meta">
          {owner && <><span className="cboard__avatar" aria-hidden="true">{initials(owner)}</span><span className="cboard__owner">{owner}</span></>}
          {note && <span className="cboard__note">{note}</span>}
        </span>
      </span>
      {!readOnly && (
        <>
          <CanvasBoardNodePorts node={node} board={board} pending={pending} arm={arm} sidesOf={sidesOf} portY={portY} sideLabel={sideLabel} />
          <button type="button" className="cboard__remove" aria-label={t('canvas.delete')} title={t('canvas.delete')} onClick={(event) => { event.stopPropagation(); removeNode(node.id); }}>
            <Trash2 size={13} />
          </button>
        </>
      )}
    </div>
  );
}

interface CanvasBoardNodePortsProps {
  node: BoardNode;
  board: Board;
  pending: { from: string; side: string | null } | null;
  arm: (from: string, side: string | null) => void;
  sidesOf: (node: BoardNode) => readonly string[] | null;
  portY: (node: BoardNode, side: string | null | undefined) => number;
  sideLabel: (side: string) => string;
}

function CanvasBoardNodePorts({ node, board, pending, arm, sidesOf, portY, sideLabel }: CanvasBoardNodePortsProps) {
  const { t } = useTranslation();
  const sides = sidesOf(node);
  const offered: (string | null)[] = sides ? [...sides] : [null];
  return (
    <>
      {offered.map((side) => {
        const taken = side !== null && board.edges.some((edge: BoardEdge) => edge.from === node.id && edge.branch === side);
        const name = side ? t('canvas.connectSide', { side: sideLabel(side) }) : t('canvas.connect');
        return (
          <button
            key={side ?? 'out'}
            type="button"
            data-side={side ?? undefined}
            className={`cboard__port cboard__port--out${side ? ` cboard__port--side cboard__port--${side}` : ''}${taken ? ' is-taken' : ''}${pending?.from === node.id && pending.side === side ? ' is-armed' : ''}`}
            style={side ? { top: portY(node, side) - 7 } : undefined}
            aria-label={name}
            title={taken && side ? t('canvas.sideTaken', { side: sideLabel(side) }) : name}
            onPointerDown={(event) => { event.stopPropagation(); arm(node.id, side); }}
            onClick={(event) => {
              event.stopPropagation();
              if (!(pending?.from === node.id && pending.side === side)) arm(node.id, side);
            }}
          >
            {side && <span className="cboard__portLabel">{sideLabel(side)}</span>}
          </button>
        );
      })}
    </>
  );
}
