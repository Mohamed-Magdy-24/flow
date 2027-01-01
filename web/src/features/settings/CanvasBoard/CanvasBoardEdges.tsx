import { useTranslation } from 'react-i18next';
import { type Board, type BoardEdge, type BoardNode } from './boardTypes';
import { NODE_W, NODE_H, PORT_Y } from './boardGeometry';

interface CanvasBoardEdgesProps {
  board: Board;
  width: number;
  height: number;
  at: (id: string) => BoardNode | undefined;
  pending: { from: string; side: string | null } | null;
  wireAt: { x: number; y: number } | null;
  selectedEdge: number | null;
  setSelectedEdge: (value: number) => void;
  simEdges: Set<number>;
  portY: (node: BoardNode, side: string | null | undefined) => number;
  sideLabel: (side: string) => string;
  branchLabel: (edge: BoardEdge, side: string) => string;
  rejoins: { from: string; to: string }[];
}

export function CanvasBoardEdges(props: CanvasBoardEdgesProps) {
  const { t } = useTranslation();
  return (
    <svg className="cboard__edges" width={props.width} height={props.height} aria-hidden="true">
      <defs>
        <marker id="cboard-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" className="cboard__arrowhead" />
        </marker>
      </defs>
      {props.board.edges.map((edge, index) => (
        <CanvasBoardEdge
          key={`${edge.from}-${edge.to}-${index}`}
          edge={edge}
          index={index}
          at={props.at}
          selectedEdge={props.selectedEdge}
          setSelectedEdge={props.setSelectedEdge}
          simEdges={props.simEdges}
          portY={props.portY}
          branchLabel={props.branchLabel}
        />
      ))}
      {props.rejoins.map((rejoin) => (
        <CanvasBoardRejoin key={`rejoin-${rejoin.from}-${rejoin.to}`} rejoin={rejoin} at={props.at} label={t('canvas.rejoin')} />
      ))}
      {props.pending && props.wireAt && (
        <CanvasBoardPendingWire pending={props.pending} wireAt={props.wireAt} at={props.at} portY={props.portY} sideLabel={props.sideLabel} />
      )}
    </svg>
  );
}

function CanvasBoardEdge({
  edge, index, at, selectedEdge, setSelectedEdge, simEdges, portY, branchLabel,
}: {
  edge: BoardEdge;
  index: number;
  at: (id: string) => BoardNode | undefined;
  selectedEdge: number | null;
  setSelectedEdge: (value: number) => void;
  simEdges: Set<number>;
  portY: (node: BoardNode, side: string | null | undefined) => number;
  branchLabel: (edge: BoardEdge, side: string) => string;
}) {
  const from = at(edge.from);
  const to = at(edge.to);
  if (!from || !to) return null;
  const x1 = from.posX + NODE_W;
  const y1 = from.posY + portY(from, edge.branch);
  const x2 = to.posX;
  const y2 = to.posY + PORT_Y;
  const wrap = to.posY > from.posY + NODE_H;
  const bend = Math.max(40, Math.abs(x2 - x1) / 2);
  const gapY = (from.posY + NODE_H + to.posY) / 2;
  const wrapX1 = from.posX + NODE_W / 2;
  const wrapX2 = to.posX + NODE_W / 2;
  const wrapY1 = from.posY + NODE_H;
  const wrapY2 = to.posY;
  const side = edge.branch ?? null;
  // A paper card keeps both sides it was drawn with, and only one of them is used. The dead one is
  // drawn as dead, so a GM sees it on the board instead of finding out later.
  const unused = from.kind === 'paper' && side !== null && from.config?.unusedSide === side;
  const bypass = side !== null && !wrap && Math.abs(to.posY - from.posY) < NODE_H;
  const d = bypass
    ? `M ${x1} ${y1} C ${x1 + bend} ${y1 - 58}, ${x2 - bend} ${y2 - 58}, ${x2} ${y2}`
    : wrap
      ? `M ${wrapX1} ${wrapY1} V ${gapY} H ${wrapX2} V ${wrapY2}`
      : `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
  return (
    <g>
      <path d={d} pathLength={1} className={`cboard__edge${side ? ` cboard__edge--${side}` : ''}${unused ? ' cboard__edge--unused' : ''}${selectedEdge === index ? ' cboard__edge--active' : ''}${simEdges.has(index) ? ' cboard__edge--simulated' : ''}`} markerEnd="url(#cboard-arrow)" onClick={() => setSelectedEdge(index)} />
      <path d={d} className={`cboard__pulse${side === 'false' ? ' cboard__pulse--back' : ''}`} />
      {side && (
        <text className={`cboard__branch cboard__branch--${side === 'false' ? 'false' : 'true'}`} x={(x1 + x2) / 2} y={wrap ? gapY - 8 : (y1 + y2) / 2 - 6} textAnchor="middle">
          {branchLabel(edge, side)}
        </text>
      )}
    </g>
  );
}

function CanvasBoardRejoin({
  rejoin, at, label,
}: {
  rejoin: { from: string; to: string };
  at: (id: string) => BoardNode | undefined;
  label: string;
}) {
  const from = at(rejoin.from);
  const to = at(rejoin.to);
  if (!from || !to) return null;
  const x1 = from.posX + NODE_W;
  const y1 = from.posY + PORT_Y;
  const x2 = to.posX;
  const y2 = to.posY + PORT_Y;
  const bend = Math.max(40, Math.abs(x2 - x1) / 2);
  const d = `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
  return (
    <g>
      <path d={d} className="cboard__edge cboard__edge--rejoin" markerEnd="url(#cboard-arrow)" />
      <path d={d} className="cboard__pulse" />
      <text className="cboard__branch" x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} textAnchor="middle">{label}</text>
    </g>
  );
}

function CanvasBoardPendingWire({
  pending, wireAt, at, portY, sideLabel,
}: {
  pending: { from: string; side: string | null };
  wireAt: { x: number; y: number };
  at: (id: string) => BoardNode | undefined;
  portY: (node: BoardNode, side: string | null | undefined) => number;
  sideLabel: (side: string) => string;
}) {
  const from = at(pending.from);
  if (!from) return null;
  const x1 = from.posX + NODE_W;
  const y1 = from.posY + portY(from, pending.side);
  const bend = Math.max(40, Math.abs(wireAt.x - x1) / 2);
  return (
    <g className="cboard__wireGroup">
      <path d={`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${wireAt.x - bend} ${wireAt.y}, ${wireAt.x} ${wireAt.y}`} className={`cboard__wire${pending.side ? ` cboard__wire--${pending.side}` : ''}`} markerEnd="url(#cboard-arrow)" />
      <circle cx={wireAt.x} cy={wireAt.y} r={5} className="cboard__wireEnd" />
      {pending.side && <text className="cboard__branch" x={(x1 + wireAt.x) / 2} y={(y1 + wireAt.y) / 2 - 8} textAnchor="middle">{sideLabel(pending.side)}</text>}
    </g>
  );
}
