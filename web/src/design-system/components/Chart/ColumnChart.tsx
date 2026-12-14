import { useChartWidth, niceTicks } from './useChartWidth';
import './Chart.css';

export interface ColumnRow {
  label: string;
  value: number;
}

const PAD = { top: 14, right: 8, bottom: 24, left: 30 };

/**
 * A column chart for a period series: months across, count up, a ruled scale behind. The last column
 * is the current period and carries the accent, so "where we are" is legible at a glance.
 */
export function ColumnChart({ rows, height = 200, formatValue = (v) => String(v) }: { rows: ColumnRow[]; height?: number; formatValue?: (v: number) => string }) {
  const { ref, width } = useChartWidth<HTMLDivElement>();
  const plotW = Math.max(40, width - PAD.left - PAD.right);
  const plotH = Math.max(40, height - PAD.top - PAD.bottom);
  const ticks = niceTicks(Math.max(1, ...rows.map((r) => r.value)));
  const top = ticks[ticks.length - 1] ?? 1;
  const slot = plotW / Math.max(rows.length, 1);
  const barW = Math.max(6, Math.min(38, slot * 0.52));
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;

  return (
    <div className="chart" ref={ref}>
      <svg className="chart__svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img">
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="chart__grid" x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
            <text className="chart__tick" x={PAD.left - 6} y={y(tick) + 3.5} textAnchor="end">
              {formatValue(tick)}
            </text>
          </g>
        ))}
        {rows.map((row, i) => {
          const cx = PAD.left + slot * i + slot / 2;
          const barH = Math.max(1, (row.value / top) * plotH);
          const current = i === rows.length - 1;
          return (
            <g key={`${row.label}-${i}`}>
              <rect
                className={`chart__column${current ? ' chart__column--current' : ''}`}
                x={cx - barW / 2}
                y={PAD.top + plotH - barH}
                width={barW}
                height={barH}
                rx={2}
                style={{ animationDelay: `${i * 40}ms` }}
              />
              <text className="chart__label" x={cx} y={height - 8} textAnchor="middle">
                {row.label}
              </text>
              <text className="chart__columnvalue" x={cx} y={PAD.top + plotH - barH - 6} textAnchor="middle">
                {formatValue(row.value)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
