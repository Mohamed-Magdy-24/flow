import { useState, type MouseEvent as ReactMouseEvent } from 'react';

interface AreaPoint {
  label: string;
  value: number;
  compare?: number;
}

interface Props {
  points: AreaPoint[];
  height?: number;
  tone?: 'light' | 'dark';
  formatValue?: (v: number) => string;
  compareLabel?: string;
}

const W = 640;
const H = 190;
const PAD_X = 8;
const PAD_TOP = 14;
const PAD_BOTTOM = 26;

interface Pt {
  x: number;
  y: number;
}

function toPts(values: number[], min: number, max: number, h: number): Pt[] {
  const span = max - min || 1;
  const stepX = (W - PAD_X * 2) / Math.max(values.length - 1, 1);
  return values.map((v, i) => ({
    x: PAD_X + i * stepX,
    y: PAD_TOP + (1 - (v - min) / span) * (h - PAD_TOP - PAD_BOTTOM),
  }));
}

/** Catmull-Rom spline rendered as cubic Beziers: the smooth Raveno curve, no straight segments. */
function smoothPath(pts: Pt[]): string {
  const start = pts[0];
  if (!start) return '';
  let d = `M${start.x.toFixed(1)},${start.y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p1 = pts[i] as Pt;
    const p2 = pts[i + 1] as Pt;
    const p0 = pts[i - 1] ?? p1;
    const p3 = pts[i + 2] ?? p2;
    const clampY = (y: number) => Math.min(Math.max(y, PAD_TOP), pts.length > 0 ? H - PAD_BOTTOM : y);
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = clampY(p2.y - (p3.y - p1.y) / 6);
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

/** Solid area line with a dashed comparison series, axes like the Raveno hero chart. */
export function AreaChart({ points, height = H, tone = 'dark', formatValue = (v) => String(v), compareLabel }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const values = points.map((p) => p.value);
  const compare = points.map((p) => p.compare ?? 0);
  const all = [...values, ...compare];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const floor = Math.max(0, Math.floor(min - span * 0.2));
  const ceil = Math.ceil(max + span * 0.15);
  const line = smoothPath(toPts(values, floor, ceil, H));
  const dashed = smoothPath(toPts(compare, floor, ceil, H));
  const last = toPts(values, floor, ceil, H).at(-1);
  const first = toPts(values, floor, ceil, H)[0];
  const area = `${line} L${last?.x ?? W - PAD_X},${H - PAD_BOTTOM} L${first?.x ?? PAD_X},${H - PAD_BOTTOM} Z`;
  const ticks = [0, 1 / 3, 2 / 3, 1].map((f) => floor + (ceil - floor) * f);
  const stepX = (W - PAD_X * 2) / Math.max(points.length - 1, 1);
  const showLabel = (i: number) => i % 2 === 0 || i === points.length - 1;
  const mainPts = toPts(values, floor, ceil, H);
  const hoverPt = hover === null ? undefined : mainPts[hover];
  const hoverData = hover === null ? undefined : points[hover];
  const fx = hoverPt ? hoverPt.x / W : 0;
  const tipShift = fx < 0.18 ? '-12%' : fx > 0.82 ? '-88%' : '-50%';

  const onMove = (e: ReactMouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round((x - PAD_X) / stepX);
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  };

  return (
    <div className="area-chart-wrap">
    <svg
      className={`area-chart area-chart--${tone}`}
      viewBox={`0 0 ${W} ${H}`}
      style={{ blockSize: height }}
      role="img"
      aria-hidden="true"
      onMouseMove={onMove}
      onMouseLeave={() => setHover(null)}
    >
      <defs>
        <linearGradient id="area-chart-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="area-chart__fill-top" />
          <stop offset="1" className="area-chart__fill-bottom" />
        </linearGradient>
        <pattern id="area-chart-stipple" width="4.2" height="4.2" patternUnits="userSpaceOnUse">
          <circle cx="1.1" cy="1.1" r="0.68" className="area-chart__grain-dot" />
        </pattern>
        <linearGradient id="area-chart-grainfade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="0.75" stopColor="#ffffff" stopOpacity="0.25" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <mask id="area-chart-grainmask">
          <rect x="0" y="0" width={W} height={H} fill="url(#area-chart-grainfade)" />
        </mask>
      </defs>
      {ticks.map((tv, i) => {
        const y = PAD_TOP + (1 - (tv - floor) / (ceil - floor)) * (H - PAD_TOP - PAD_BOTTOM);
        const label = Math.round(tv);
        // Small ranges round several ticks to the same number; label each value once and keep the grid lines.
        const repeated = ticks.slice(0, i).some((prev) => Math.round(prev) === label);
        return (
          <g key={i}>
            <line className="area-chart__grid" x1={PAD_X} x2={W - PAD_X} y1={y} y2={y} />
            {repeated ? null : (
              <text className="area-chart__tick" x={PAD_X} y={y - 4}>
                {formatValue(label)}
              </text>
            )}
          </g>
        );
      })}
      <g className="area-chart__rise">
        <path className="area-chart__fill" d={area} />
        <path className="area-chart__grain" d={area} fill="url(#area-chart-stipple)" mask="url(#area-chart-grainmask)" />
      </g>
      <path className="area-chart__dashed" d={dashed} fill="none" />
      <path className="area-chart__line" d={line} fill="none" pathLength={1} />
      {points.map((p, i) =>
        showLabel(i) ? (
          <text key={p.label} className="area-chart__label" x={PAD_X + i * stepX} y={H - 8} textAnchor="middle">
            {p.label}
          </text>
        ) : null,
      )}
      {hoverPt ? <circle className="area-chart__hoverdot" cx={hoverPt.x} cy={hoverPt.y} r="3.5" /> : null}
    </svg>
    {hoverPt && hoverData ? (
      <div
        className="area-chart__tooltip"
        style={{ insetInlineStart: `${fx * 100}%`, top: `${(hoverPt.y / H) * 100}%`, transform: `translate(${tipShift}, calc(-100% - 12px))` }}
      >
        <span className="area-chart__tipvalue">{formatValue(hoverData.value)}</span>
        <span className="area-chart__tiplabel">{hoverData.label}</span>
        {compareLabel !== undefined && hoverData.compare !== undefined ? (
          <span className="area-chart__tipcompare">
            {compareLabel} {formatValue(hoverData.compare)}
          </span>
        ) : null}
      </div>
    ) : null}
    </div>
  );
}
