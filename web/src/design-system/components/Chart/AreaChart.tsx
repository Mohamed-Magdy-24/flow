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
}

const W = 640;
const H = 190;
const PAD_X = 8;
const PAD_TOP = 14;
const PAD_BOTTOM = 26;

function pathFor(values: number[], min: number, max: number, h: number): string {
  const span = max - min || 1;
  const stepX = (W - PAD_X * 2) / Math.max(values.length - 1, 1);
  return values
    .map((v, i) => {
      const x = PAD_X + i * stepX;
      const y = PAD_TOP + (1 - (v - min) / span) * (h - PAD_TOP - PAD_BOTTOM);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/** Solid area line with a dashed comparison series, axes like the Raveno hero chart. */
export function AreaChart({ points, height = H, tone = 'dark', formatValue = (v) => String(v) }: Props) {
  const values = points.map((p) => p.value);
  const compare = points.map((p) => p.compare ?? 0);
  const all = [...values, ...compare];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const floor = Math.max(0, Math.floor(min - span * 0.2));
  const ceil = Math.ceil(max + span * 0.15);
  const line = pathFor(values, floor, ceil, H);
  const dashed = pathFor(compare, floor, ceil, H);
  const area = `${line} L${W - PAD_X},${H - PAD_BOTTOM} L${PAD_X},${H - PAD_BOTTOM} Z`;
  const ticks = [0, 0.5, 1].map((f) => floor + (ceil - floor) * f);
  const stepX = (W - PAD_X * 2) / Math.max(points.length - 1, 1);
  return (
    <svg className={`area-chart area-chart--${tone}`} viewBox={`0 0 ${W} ${H}`} style={{ blockSize: height }} role="img" aria-hidden="true">
      {ticks.map((tv, i) => {
        const y = PAD_TOP + (1 - (tv - floor) / (ceil - floor)) * (H - PAD_TOP - PAD_BOTTOM);
        return (
          <g key={i}>
            <line className="area-chart__grid" x1={PAD_X} x2={W - PAD_X} y1={y} y2={y} />
            <text className="area-chart__tick" x={PAD_X} y={y - 4}>
              {formatValue(Math.round(tv))}
            </text>
          </g>
        );
      })}
      <path className="area-chart__fill" d={area} />
      <path className="area-chart__dashed" d={dashed} fill="none" />
      <path className="area-chart__line" d={line} fill="none" pathLength={1} />
      {points.map((p, i) => (
        <text key={p.label} className="area-chart__label" x={PAD_X + i * stepX} y={H - 8} textAnchor="middle">
          {p.label}
        </text>
      ))}
    </svg>
  );
}
