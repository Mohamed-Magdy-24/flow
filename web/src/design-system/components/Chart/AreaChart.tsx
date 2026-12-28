import { type MouseEvent as ReactMouseEvent } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useChartWidth, niceTicks } from './useChartWidth';
import './Chart.css';

interface AreaPoint {
  label: string;
  value: number;
  compare?: number;
}

interface Props {
  points: AreaPoint[];
  height?: number;
  /** Kept for callers that drew this chart on a dark plate; the theme decides the colours now. */
  tone?: 'light' | 'dark';
  formatValue?: (v: number) => string;
  compareLabel?: string;
}

const PAD = { top: 16, right: 12, bottom: 26, left: 34 };

/**
 * A time series drawn to the space it is given: a ruled plot, a solid line for the series, a dashed
 * line for the comparison, and a crosshair that names the point under the cursor. Nothing here is
 * decoration: the ticks are the reader's scale, and the labels are the real periods.
 */
export function AreaChart({ points, height = 220, formatValue = (v) => String(v), compareLabel }: Props) {
  const { ref, width } = useChartWidth<HTMLDivElement>();
  const { state, setter } = useViewModelState({ hover: null as number | null });
  const { hover } = state; const setHover = setter('hover');

  const plotW = Math.max(40, width - PAD.left - PAD.right);
  const plotH = Math.max(40, height - PAD.top - PAD.bottom);
  const values = points.map((p) => p.value);
  const compare = points.map((p) => p.compare ?? 0);
  const peak = Math.max(1, ...values, ...(compareLabel ? compare : []));
  const ticks = niceTicks(peak);
  const top = ticks[ticks.length - 1] ?? 1;

  const x = (i: number) => PAD.left + (points.length <= 1 ? plotW / 2 : (i * plotW) / (points.length - 1));
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;

  const line = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const dashed = compare.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(values.length - 1).toFixed(1)},${PAD.top + plotH} L${x(0).toFixed(1)},${PAD.top + plotH} Z`;

  const stepX = points.length <= 1 ? plotW : plotW / (points.length - 1);
  const onMove = (e: ReactMouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * width;
    setHover(Math.max(0, Math.min(points.length - 1, Math.round((px - PAD.left) / stepX))));
  };

  const hoverPoint = hover === null ? undefined : points[hover];
  const hoverX = hover === null ? 0 : x(hover);
  const hoverY = hover === null ? 0 : y(values[hover] ?? 0);
  const tipSide = hoverX / Math.max(width, 1) > 0.7 ? 'end' : 'start';

  return (
    <div className="chart" ref={ref}>
      <svg
        className="chart__svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={points.map((p) => `${p.label}: ${formatValue(p.value)}`).join(', ')}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="chart-area-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" className="chart__fill-top" />
            <stop offset="100%" className="chart__fill-bottom" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="chart__grid" x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
            <text className="chart__tick" x={PAD.left - 8} y={y(tick) + 3.5} textAnchor="end">
              {formatValue(tick)}
            </text>
          </g>
        ))}
        <path className="chart__area" d={area} fill="url(#chart-area-fill)" />
        {compareLabel ? <path className="chart__compare" d={dashed} fill="none" /> : null}
        <path className="chart__line" d={line} fill="none" pathLength={1} />
        {points.map((p, i) => (
          <text key={`${p.label}-${i}`} className="chart__label" x={x(i)} y={height - 8} textAnchor="middle">
            {p.label}
          </text>
        ))}
        {hoverPoint ? (
          <g className="chart__crosshair">
            <line x1={hoverX} x2={hoverX} y1={PAD.top} y2={PAD.top + plotH} />
            <circle cx={hoverX} cy={hoverY} r={3.5} />
          </g>
        ) : null}
      </svg>
      {hoverPoint ? (
        <div className={`chart__tip chart__tip--${tipSide}`} style={{ insetInlineStart: `${hoverX}px`, top: `${hoverY}px` }}>
          <span className="chart__tipvalue">{formatValue(hoverPoint.value)}</span>
          <span className="chart__tiplabel">{hoverPoint.label}</span>
          {compareLabel !== undefined && hoverPoint.compare !== undefined ? (
            <span className="chart__tipcompare">
              {compareLabel} {formatValue(hoverPoint.compare)}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
