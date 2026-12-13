import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, GitBranch, ListTree, Paperclip, Play, Plus, Trash2, UserCheck, Zap } from 'lucide-react';
import { Button, IconButton } from '../../design-system/components';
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
  ownerRole: string | null;
  stepNo: number | null;
  config: Record<string, unknown>;
}

export interface BoardEdge {
  from: string;
  to: string;
}

export interface Board {
  nodes: BoardNode[];
  edges: BoardEdge[];
}

export const NODE_W = 220;
const NODE_H = 92;
const MIN_W = 880;
const MIN_H = 480;

const KIND_ICON: Record<string, ReactNode> = {
  trigger: <Play size={16} />,
  approval: <UserCheck size={16} />,
  action: <Zap size={16} />,
  field_group: <ListTree size={16} />,
  attachment: <Paperclip size={16} />,
  cycle_link: <GitBranch size={16} />,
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
  readOnly?: boolean;
}

/**
 * The node canvas. Nodes are cards with an icon, a label, an owner and a state; edges are curved lines
 * that draw themselves in. Dragging moves a card, the out port starts a connection, Delete removes.
 */
export function CanvasBoard({ board, kinds, onChange, inspector, kindLabel, labelOf, ownerLabel, nodeNote, readOnly }: Props) {
  const { t } = useTranslation();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<number | null>(null);
  const drag = useRef<{ id: string; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const surface = useRef<HTMLDivElement | null>(null);

  const selected = board.nodes.find((n) => n.id === selectedId) ?? null;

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

  const addNode = (kind: string) => {
    const lowest = board.nodes.reduce((max, n) => Math.max(max, n.posY), 0);
    const node = emptyNode(kind, kindLabel(kind), 40, board.nodes.length === 0 ? 40 : lowest + 130);
    onChange({ ...board, nodes: [...board.nodes, node] });
    setSelectedId(node.id);
  };

  const connect = (to: string) => {
    if (!pendingFrom || pendingFrom === to) {
      setPendingFrom(null);
      return;
    }
    const exists = board.edges.some((e) => e.from === pendingFrom && e.to === to);
    if (!exists) onChange({ ...board, edges: [...board.edges, { from: pendingFrom, to }] });
    setPendingFrom(null);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPendingFrom(null);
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
  }, [readOnly, selectedId, removeNode]);

  const width = Math.max(MIN_W, ...board.nodes.map((n) => n.posX + NODE_W + 120));
  const height = Math.max(MIN_H, ...board.nodes.map((n) => n.posY + NODE_H + 120));
  const at = (id: string) => board.nodes.find((n) => n.id === id);

  return (
    <div className="cboard">
      {!readOnly && (
        <div className="cboard__tools">
          <span className="cboard__toolsLabel">{t('canvas.add')}</span>
          {kinds.map((kind) => (
            <Button key={kind} variant="secondary" size="sm" onClick={() => addNode(kind)}>
              <Plus size={14} />
              {kindLabel(kind)}
            </Button>
          ))}
          {pendingFrom && (
            <span className="cboard__pending">
              {t('canvas.connectHint')}
              <button type="button" className="cboard__cancel" onClick={() => setPendingFrom(null)}>
                {t('canvas.cancelConnect')}
              </button>
            </span>
          )}
        </div>
      )}

      <div className="cboard__split">
        <div
          className={`cboard__surface${pendingFrom ? ' cboard__surface--linking' : ''}`}
          ref={surface}
          style={{ width, height }}
          onPointerDown={(e) => {
            if (e.target === surface.current) {
              setSelectedId(null);
              setSelectedEdge(null);
            }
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
              const y1 = from.posY + NODE_H / 2;
              const x2 = to.posX;
              const y2 = to.posY + NODE_H / 2;
              const bend = Math.max(40, Math.abs(x2 - x1) / 2);
              const d = `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
              return (
                <path
                  key={`${edge.from}-${edge.to}-${index}`}
                  d={d}
                  pathLength={1}
                  className={`cboard__edge${selectedEdge === index ? ' cboard__edge--active' : ''}`}
                  markerEnd="url(#cboard-arrow)"
                  onClick={() => setSelectedEdge(index)}
                />
              );
            })}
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
                }`}
                style={{ transform: `translate3d(${node.posX}px, ${node.posY}px, 0)` }}
                role="button"
                tabIndex={0}
                aria-label={label}
                onPointerDown={(e) => {
                  if (readOnly) return;
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  drag.current = { id: node.id, startX: e.clientX, startY: e.clientY, originX: node.posX, originY: node.posY };
                }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (!d || d.id !== node.id) return;
                  update(node.id, { posX: Math.round(d.originX + (e.clientX - d.startX)), posY: Math.round(d.originY + (e.clientY - d.startY)) });
                }}
                onPointerUp={() => {
                  drag.current = null;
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
                    <button
                      type="button"
                      className="cboard__port cboard__port--out"
                      aria-label={t('canvas.connect')}
                      title={t('canvas.connect')}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingFrom(node.id === pendingFrom ? null : node.id);
                      }}
                    />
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
