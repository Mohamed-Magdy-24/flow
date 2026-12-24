import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Circle, GitBranch, Maximize2, Minimize2, Minus, Play, Plus, Scan, Undo2, UserCheck, Zap } from 'lucide-react';
import type { CycleGraphNode, DocumentDetail } from '../../shared/api/types';
import { iso } from '../../shared/bidi';
import { graphForDocument } from './cycleGraphState';
import './LiveCycleGraph.css';

/**
 * The cycle canvas itself, live: the nodes and wires exactly as they were drawn in the
 * editor — true and false sides included — with this paper's place on them. The node
 * holding the paper pulses, the path it has walked is lit, the side of a branch it did
 * not take is dimmed, and what is still ahead is an outline. The detail page re-reads the
 * paper every few seconds while it walks, so the highlight moves on its own the moment a
 * stage is decided, whoever decided it. Drag to pan, Ctrl+scroll or the buttons to zoom,
 * Fit to see the whole route, full screen to read a wide cycle.
 */

// The editor's card geometry, so a graph drawn there reads the same here.
const NODE_W = 264;
const NODE_H = 88;
const PAD = 32;
const MIN_ZOOM = 0.2;
const MAX_ZOOM = 1.8;

const KIND_ICON: Record<string, typeof Circle> = {
  trigger: Play,
  approval: UserCheck,
  action: Zap,
};

interface View {
  tx: number;
  ty: number;
  zoom: number;
}

export function LiveCycleGraph({ doc }: { doc: DocumentDetail }) {
  const { t } = useTranslation();
  const graph = useMemo(() => graphForDocument(doc), [doc]);
  const root = useRef<HTMLElement | null>(null);
  const viewport = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState<View>({ tx: 0, ty: 0, zoom: 1 });
  const [fullscreen, setFullscreen] = useState(false);
  const drag = useRef<{ startX: number; startY: number; tx: number; ty: number } | null>(null);

  const placed = useMemo(() => {
    const minX = Math.min(...graph.nodes.map((n) => n.posX));
    const minY = Math.min(...graph.nodes.map((n) => n.posY));
    const nodes = graph.nodes.map((n) => ({ ...n, x: n.posX - minX + PAD, y: n.posY - minY + PAD }));
    const width = Math.max(...nodes.map((n) => n.x + NODE_W)) + PAD;
    const height = Math.max(...nodes.map((n) => n.y + NODE_H)) + PAD;
    return { nodes, byId: new Map(nodes.map((n) => [n.id, n])), width, height };
  }, [graph]);

  const fit = () => {
    const box = viewport.current;
    if (!box) return;
    const zoom = Math.max(MIN_ZOOM, Math.min(1, box.clientWidth / placed.width, box.clientHeight / placed.height));
    setView({ zoom, tx: (box.clientWidth - placed.width * zoom) / 2, ty: (box.clientHeight - placed.height * zoom) / 2 });
  };

  // Fit once the board has a size, and again only when the drawn graph itself changes —
  // a live poll that moves the highlight must never move the reader's pan or zoom.
  const graphSignature = graph.nodes.map((n) => n.id).join('|');
  const fittedFor = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (fittedFor.current === graphSignature) return;
    fittedFor.current = graphSignature;
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graphSignature, placed.width, placed.height]);

  useEffect(() => {
    const onFullscreen = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, []);

  // Ctrl/cmd + wheel (and a trackpad pinch, which arrives the same way) zooms toward the
  // pointer instead of scrolling the page away from the graph.
  useEffect(() => {
    const box = viewport.current;
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = box.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      setView((v) => {
        const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
        const scale = zoom / v.zoom;
        return { zoom, tx: px - (px - v.tx) * scale, ty: py - (py - v.ty) * scale };
      });
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, []);

  const zoomBy = (factor: number) =>
    setView((v) => {
      const box = viewport.current;
      const cx = box ? box.clientWidth / 2 : 0;
      const cy = box ? box.clientHeight / 2 : 0;
      const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v.zoom * factor));
      const scale = zoom / v.zoom;
      return { zoom, tx: cx - (cx - v.tx) * scale, ty: cy - (cy - v.ty) * scale };
    });

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    drag.current = { startX: e.clientX, startY: e.clientY, tx: view.tx, ty: view.ty };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const held = drag.current;
    if (!held) return;
    setView((v) => ({ ...v, tx: held.tx + e.clientX - held.startX, ty: held.ty + e.clientY - held.startY }));
  };
  const endDrag = () => {
    drag.current = null;
  };

  const labelOf = (node: CycleGraphNode): string => {
    if (node.ownerName) return iso(node.ownerName);
    if (node.label.startsWith('canvas.')) return t(node.label);
    if (node.ownerRole && node.label === node.ownerRole) return t(`roles.${node.ownerRole}`, { defaultValue: node.ownerRole });
    return node.label;
  };
  const stateLabel = (node: CycleGraphNode): string =>
    node.state === 'current'
      ? t('flow.graphCurrent')
      : node.state === 'completed'
        ? t('flow.graphCompleted')
        : node.state === 'not_taken'
          ? t('flow.graphNotTaken')
          : node.state === 'returned'
            ? t('flow.returned')
            : t('flow.graphUpcoming');
  const decidedBy = new Map(
    doc.steps.filter((s) => s.revision === doc.revision && s.decision === 'approved' && s.assignee_name).map((s) => [s.step_no, s.assignee_name as string]),
  );
  const holdersNow = doc.pendingHolders.map((h) => h.name).filter(Boolean).join(t('canvas.nameSeparator'));
  const subLine = (node: CycleGraphNode): string => {
    const parts: string[] = [];
    if (node.stepNo !== null) parts.push(t('flow.stage', { n: node.stepNo }));
    if (node.state === 'current' && holdersNow) parts.push(iso(holdersNow));
    else if (node.state === 'completed' && node.stepNo !== null && decidedBy.has(node.stepNo)) {
      parts.push(t('flow.approvedByNoDate', { name: iso(decidedBy.get(node.stepNo)!) }));
    } else parts.push(stateLabel(node));
    return parts.join(' · ');
  };

  const edgePath = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const x1 = from.x + NODE_W;
    const y1 = from.y + NODE_H / 2;
    const x2 = to.x;
    const y2 = to.y + NODE_H / 2;
    if (x2 >= x1 - 8) {
      const bend = Math.max(40, Math.abs(x2 - x1) / 2);
      return { d: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`, labelX: (x1 + x2) / 2, labelY: (y1 + y2) / 2 };
    }
    // A wire back to an earlier card (a loop, or the false side drawn under the true one)
    // leaves by the bottom and arrives by the bottom, sagging below both cards.
    const bx1 = from.x + NODE_W / 2;
    const by1 = from.y + NODE_H;
    const bx2 = to.x + NODE_W / 2;
    const by2 = to.y + NODE_H;
    const sag = Math.max(by1, by2) + 56;
    return {
      d: `M ${bx1} ${by1} C ${bx1} ${sag}, ${bx2} ${sag}, ${bx2} ${by2}`,
      labelX: (bx1 + bx2) / 2,
      labelY: sag - 8,
    };
  };

  const current = graph.nodes.find((n) => n.state === 'current');

  return (
    <section className="lgraph" aria-label={t('flow.cycleTitle')} ref={root}>
      <header className="lgraph__head">
        <span className="eyebrow">{t('flow.cycleTitle')}</span>
        <span className="lgraph__now" role="status">
          {current ? `${t('flow.graphCurrent')}: ${labelOf(current)}` : t(`status.${doc.status}`, { defaultValue: doc.status })}
        </span>
        <span className="lgraph__tools">
          <button type="button" aria-label={t('canvas.zoomOut')} title={t('canvas.zoomOut')} onClick={() => zoomBy(1 / 1.2)}>
            <Minus size={14} aria-hidden="true" />
          </button>
          <span className="lgraph__zoom" title={t('canvas.zoomHint')}>{Math.round(view.zoom * 100)}%</span>
          <button type="button" aria-label={t('canvas.zoomIn')} title={t('canvas.zoomIn')} onClick={() => zoomBy(1.2)}>
            <Plus size={14} aria-hidden="true" />
          </button>
          <button type="button" aria-label={t('canvas.fit')} title={t('canvas.fit')} onClick={fit}>
            <Scan size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={fullscreen ? t('canvas.exitFullscreen') : t('canvas.fullscreen')}
            title={fullscreen ? t('canvas.exitFullscreen') : t('canvas.fullscreen')}
            aria-pressed={fullscreen}
            onClick={toggleFullscreen}
          >
            {fullscreen ? <Minimize2 size={14} aria-hidden="true" /> : <Maximize2 size={14} aria-hidden="true" />}
          </button>
        </span>
      </header>

      <div
        className="lgraph__viewport"
        dir="ltr"
        ref={viewport}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          className="lgraph__surface"
          style={{ width: placed.width, height: placed.height, transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.zoom})` }}
        >
          <svg className="lgraph__wires" width={placed.width} height={placed.height} aria-hidden="true">
            <defs>
              <marker id="lgraph-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" className="lgraph__arrowhead" />
              </marker>
            </defs>
            {graph.edges.map((edge, index) => {
              const from = placed.byId.get(edge.from);
              const to = placed.byId.get(edge.to);
              if (!from || !to) return null;
              const { d } = edgePath(from, to);
              return (
                <g key={`${edge.from}-${edge.to}-${edge.branch ?? ''}-${index}`}>
                  <path d={d} className={`lgraph__wire lgraph__wire--${edge.state}`} markerEnd="url(#lgraph-arrow)" />
                  {edge.state === 'current' ? <path d={d} className="lgraph__wire-flow" /> : null}
                </g>
              );
            })}
          </svg>

          {graph.edges.map((edge, index) => {
            if (!edge.branch) return null;
            const from = placed.byId.get(edge.from);
            const to = placed.byId.get(edge.to);
            if (!from || !to) return null;
            const { labelX, labelY } = edgePath(from, to);
            return (
              <span
                key={`branch-${index}`}
                className={`lgraph__branch lgraph__branch--${edge.branch} lgraph__branch--${edge.state}`}
                style={{ left: labelX, top: labelY }}
              >
                {t(`canvas.branch.${edge.branch}`)}
              </span>
            );
          })}

          <ul className="lgraph__nodes">
            {placed.nodes.map((node) => {
              const Icon = KIND_ICON[node.kind] ?? Circle;
              const takenSide = graph.takenBranchByNode[node.id];
              return (
                <li
                  key={node.id}
                  className={`lgraph__node lgraph__node--${node.state}`}
                  style={{ left: node.x, top: node.y, width: NODE_W, height: NODE_H }}
                  aria-label={`${labelOf(node)} — ${stateLabel(node)}`}
                  aria-current={node.state === 'current' ? 'step' : undefined}
                >
                  <span className="lgraph__node-icon" aria-hidden="true">
                    {node.state === 'completed' ? <Check size={16} /> : node.state === 'returned' ? <Undo2 size={16} /> : <Icon size={16} />}
                  </span>
                  <span className="lgraph__node-text">
                    <strong className="lgraph__node-label">{labelOf(node)}</strong>
                    <span className="lgraph__node-sub">{subLine(node)}</span>
                    <span className="lgraph__node-chips">
                      {node.condition ? (
                        <em className="lgraph__chip">
                          <GitBranch size={11} aria-hidden="true" />
                          {takenSide ? t(`canvas.branch.${takenSide}`) : t('canvas.condition')}
                        </em>
                      ) : null}
                      {node.requiresSignature ? <em className="lgraph__chip">{t('flow.signs')}</em> : null}
                    </span>
                  </span>
                  {node.state === 'current' ? <span className="lgraph__pulse" aria-hidden="true" /> : null}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <footer className="lgraph__legend">
        <span><i className="lgraph__swatch lgraph__swatch--completed" aria-hidden="true" />{t('flow.graphCompleted')}</span>
        <span><i className="lgraph__swatch lgraph__swatch--current" aria-hidden="true" />{t('flow.graphCurrent')}</span>
        <span><i className="lgraph__swatch lgraph__swatch--upcoming" aria-hidden="true" />{t('flow.graphUpcoming')}</span>
        <span><i className="lgraph__swatch lgraph__swatch--not_taken" aria-hidden="true" />{t('flow.graphNotTaken')}</span>
        <span className="lgraph__hint">{t('flow.graphHint')}</span>
      </footer>
    </section>
  );
}
