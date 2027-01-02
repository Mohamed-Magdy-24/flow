import { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { DocumentDetail } from '../../../shared/api/types';
import { graphForDocument } from '../cycleGraphState';
import { NODE_H } from './GraphNodeHeight';
import { NODE_W } from './GraphNodeWidth';
import { PAD } from './GraphPadding';
import { useGraphLabels } from './GraphLabels';
import { useLiveGraphViewport } from './useLiveGraphViewport';
import { LiveGraphCanvas } from './LiveGraphCanvas';
import { LiveGraphHeader, LiveGraphLegend } from './LiveGraphHeader';
import { nodeOutcome } from './nodeOutcome';
import { useNow } from './useNow';
export function LiveCycleGraph({ doc }: { doc: DocumentDetail }) {
  const { t } = useTranslation();
  const graph = useMemo(() => graphForDocument(doc), [doc]);
  const labels = useGraphLabels(doc);
  const root = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const placed = useMemo(() => placeGraph(graph), [graph]);
  const controls = useLiveGraphViewport(graph, placed.width, placed.height, root, viewport);
  const current = graph.nodes.find((node) => node.state === 'current');
  // His part 4: each node shows its own result, and the running one carries a timer that counts up.
  const outcomes = useMemo(() => new Map(graph.nodes.map((node) => [node.id, nodeOutcome(doc, node)])), [doc, graph]);
  const now = useNow(Boolean(current));

  return <section className="lgraph" aria-label={t('flow.cycleTitle')} ref={root}>
    <LiveGraphHeader
      current={current}
      labels={labels}
      fallback={t(`status.${doc.status}`, { defaultValue: doc.status })}
      zoom={controls.view.zoom}
      fullscreen={controls.fullscreen}
      onZoom={controls.zoomBy}
      onFit={controls.fit}
      onToggleFullscreen={controls.toggleFullscreen}
    />
    <LiveGraphCanvas
      graph={graph}
      placed={placed}
      view={controls.view}
      labels={labels}
      outcomes={outcomes}
      now={now}
      viewport={viewport}
      onPointerDown={controls.onPointerDown}
      onPointerMove={controls.onPointerMove}
      onPointerEnd={controls.endDrag}
    />
    <LiveGraphLegend />
  </section>;
}

function placeGraph(graph: ReturnType<typeof graphForDocument>) {
  const minX = Math.min(...graph.nodes.map((node) => node.posX));
  const minY = Math.min(...graph.nodes.map((node) => node.posY));
  const nodes = graph.nodes.map((node) => ({ ...node, x: node.posX - minX + PAD, y: node.posY - minY + PAD }));
  const width = Math.max(...nodes.map((node) => node.x + NODE_W)) + PAD;
  const height = Math.max(...nodes.map((node) => node.y + NODE_H)) + PAD;
  return { nodes, byId: new Map(nodes.map((node) => [node.id, node])), width, height };
}
