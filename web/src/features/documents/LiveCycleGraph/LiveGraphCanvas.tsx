import { Check, GitBranch, Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { type CycleGraph, type CycleGraphNode } from '../../../shared/api/types';
import { type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { type GraphLabels } from './GraphLabels';
import { edgePath } from './edgePath';
import { graphKindIcon } from './GraphKindIcon';
import { type View } from './GraphViewTransform';
import { NODE_H } from './GraphNodeHeight';
import { type NodeOutcome } from './nodeOutcome';
import { NodeOutcomeLine } from './NodeOutcomeLine';
import { NODE_W } from './GraphNodeWidth';

export type PositionedNode = CycleGraphNode & { x: number; y: number };
export interface PlacedGraph {
  nodes: PositionedNode[];
  byId: Map<string, PositionedNode>;
  width: number;
  height: number;
}

export function LiveGraphCanvas({
  graph, placed, view, labels, outcomes, now, onPointerDown, onPointerMove, onPointerEnd,
  viewport,
}: {
  graph: CycleGraph;
  placed: PlacedGraph;
  view: View;
  labels: GraphLabels;
  outcomes: Map<string, NodeOutcome>;
  now: number;
  viewport: RefObject<HTMLDivElement>;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerEnd: () => void;
}) {
  return <div className="lgraph__viewport" dir="ltr" ref={viewport} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
    <div className="lgraph__surface" style={{ width: placed.width, height: placed.height, transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.zoom})` }}>
      <GraphWires graph={graph} placed={placed} />
      <GraphBranches graph={graph} placed={placed} />
      <GraphNodes graph={graph} placed={placed} labels={labels} outcomes={outcomes} now={now} />
    </div>
  </div>;
}

function GraphWires({ graph, placed }: { graph: CycleGraph; placed: PlacedGraph }) {
  return <svg className="lgraph__wires" width={placed.width} height={placed.height} aria-hidden="true">
    <defs><marker id="lgraph-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" className="lgraph__arrowhead" />
    </marker></defs>
    {graph.edges.map((edge, index) => {
      const from = placed.byId.get(edge.from);
      const to = placed.byId.get(edge.to);
      if (!from || !to) return null;
      const { d } = edgePath(from, to);
      return <g key={`${edge.from}-${edge.to}-${edge.branch ?? ''}-${index}`}>
        <path d={d} className={`lgraph__wire lgraph__wire--${edge.state}`} markerEnd="url(#lgraph-arrow)" />
        {edge.state === 'current' ? <path d={d} className="lgraph__wire-flow" /> : null}
      </g>;
    })}
  </svg>;
}

function GraphBranches({ graph, placed }: { graph: CycleGraph; placed: PlacedGraph }) {
  const { t } = useTranslation();
  return <>
    {graph.edges.map((edge, index) => {
      if (!edge.branch) return null;
      const from = placed.byId.get(edge.from);
      const to = placed.byId.get(edge.to);
      if (!from || !to) return null;
      const { labelX, labelY } = edgePath(from, to);
      return <span key={`branch-${index}`} className={`lgraph__branch lgraph__branch--${edge.branch} lgraph__branch--${edge.state}`}
        style={{ left: labelX, top: labelY }}>{t(`canvas.branch.${edge.branch}`)}</span>;
    })}
  </>;
}

function GraphNodes({ graph, placed, labels, outcomes, now }: {
  graph: CycleGraph; placed: PlacedGraph; labels: GraphLabels; outcomes: Map<string, NodeOutcome>; now: number;
}) {
  return <ul className="lgraph__nodes">{placed.nodes.map((node) => (
    <GraphNode key={node.id} graph={graph} node={node} labels={labels} outcome={outcomes.get(node.id)} now={now} />
  ))}</ul>;
}

function GraphNode({ graph, node, labels, outcome, now }: {
  graph: CycleGraph; node: PositionedNode; labels: GraphLabels; outcome: NodeOutcome | undefined; now: number;
}) {
  const { t } = useTranslation();
  const Icon = graphKindIcon(node.kind);
  const takenSide = graph.takenBranchByNode[node.id];
  return <li className={`lgraph__node lgraph__node--${node.state}`} style={{ left: node.x, top: node.y, width: NODE_W, height: NODE_H }}
    aria-label={`${labels.labelOf(node)} — ${labels.stateLabel(node)}`} aria-current={node.state === 'current' ? 'step' : undefined}>
    <span className="lgraph__node-icon" aria-hidden="true">
      {node.state === 'completed' ? <Check size={16} /> : node.state === 'returned' ? <Undo2 size={16} /> : <Icon size={16} />}
    </span>
    <span className="lgraph__node-text">
      <strong className="lgraph__node-label">{labels.labelOf(node)}</strong>
      <span className="lgraph__node-sub">{labels.subLine(node)}</span>
      {outcome && <NodeOutcomeLine outcome={outcome} now={now} />}
      <span className="lgraph__node-chips">
        {node.condition ? <em className="lgraph__chip"><GitBranch size={11} aria-hidden="true" />{takenSide ? t(`canvas.branch.${takenSide}`) : t('canvas.condition')}</em> : null}
        {node.requiresSignature ? <em className="lgraph__chip">{t('flow.signs')}</em> : null}
      </span>
    </span>
    {node.state === 'current' ? <span className="lgraph__pulse" aria-hidden="true" /> : null}
  </li>;
}
