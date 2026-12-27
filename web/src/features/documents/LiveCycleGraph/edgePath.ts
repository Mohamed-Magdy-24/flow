import { NODE_H } from './GraphNodeHeight';
import { NODE_W } from './GraphNodeWidth';
export interface GraphPoint {
  x: number;
  y: number;
}

export function edgePath(from: GraphPoint, to: GraphPoint) {
  const x1 = from.x + NODE_W;
  const y1 = from.y + NODE_H / 2;
  const x2 = to.x;
  const y2 = to.y + NODE_H / 2;
  if (x2 >= x1 - 8) {
    const bend = Math.max(40, Math.abs(x2 - x1) / 2);
    return { d: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`, labelX: (x1 + x2) / 2, labelY: (y1 + y2) / 2 };
  }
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
}
