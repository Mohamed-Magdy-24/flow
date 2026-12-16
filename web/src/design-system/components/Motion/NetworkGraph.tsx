import type { CSSProperties } from 'react';
import './Motion.css';

export type NodeState = 'done' | 'current' | 'todo';

export interface GraphNode {
  id: string;
  label: string;
  state: NodeState;
}

export interface GraphEdge {
  from: string;
  to: string;
  /** Travelled already, being travelled now, or still ahead: the edge is inked accordingly. */
  state?: NodeState;
}

interface Props {
  nodes: GraphNode[];
  edges: GraphEdge[];
  label: string;
  /** Mirrors the layout so the first node sits where the reader starts reading. */
  rtl?: boolean;
}

const WIDTH = 460;
const HEIGHT = 320;

/**
 * Nodes on an ellipse joined by thin edges: the edges draw themselves in, the nodes fade up in
 * order, and the node the document stands at now is filled and ringed. Positions come from the
 * node list, never from a fixed picture.
 */
export function NetworkGraph({ nodes, edges, label, rtl = false }: Props) {
  const cx = WIDTH / 2;
  const cy = HEIGHT / 2;
  const rx = WIDTH * 0.33;
  const ry = HEIGHT * 0.29;
  const point = (index: number, total: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / Math.max(1, total);
    const x = cx + rx * Math.cos(angle);
    return { x: rtl ? WIDTH - x : x, y: cy + ry * Math.sin(angle), angle };
  };
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const placed = new Map(nodes.map((n, i) => [n.id, point(i, nodes.length)]));

  return (
    <svg className="ng" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
      <g className="ng__edges" aria-hidden="true">
        {edges.map((edge, i) => {
          const a = placed.get(edge.from);
          const b = placed.get(edge.to);
          if (!a || !b) return null;
          return (
            <line
              key={`${edge.from}-${edge.to}`}
              className={edge.state ? `ng__edge ng__edge--${edge.state}` : 'ng__edge'}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              pathLength={1}
              style={{ '--i': i } as CSSProperties}
            />
          );
        })}
      </g>
      <g className="ng__nodes">
        {nodes.map((node, i) => {
          const p = placed.get(node.id)!;
          const labelX = cx + (p.x - cx) * 1.34;
          const labelY = cy + (p.y - cy) * 1.38;
          const active = node.state === 'current';
          return (
            <g key={node.id} className={`ng__node ng__node--${node.state}`} style={{ '--i': index.get(node.id) ?? i } as CSSProperties}>
              {active ? <circle className="ng__halo" cx={p.x} cy={p.y} r={14} aria-hidden="true" /> : null}
              {active ? <circle className="ng__halo ng__halo--outer" cx={p.x} cy={p.y} r={20} aria-hidden="true" /> : null}
              <circle className="ng__dot" cx={p.x} cy={p.y} r={active ? 8 : 6} />
              <text className="ng__label" x={labelX} y={labelY} textAnchor="middle" dominantBaseline="middle">
                {node.label}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
