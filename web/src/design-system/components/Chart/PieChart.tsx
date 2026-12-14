import { useId } from 'react';
import './Chart.css';

export interface PieSlice {
  label: string;
  value: number;
}

/**
 * A donut for a part-of-whole split, drawn from the accent ramp: the largest share takes the accent,
 * the rest step down through the same hue so the reader sees one measure, not eight colours.
 */
const RAMP = ['var(--color-accent)', 'color-mix(in srgb, var(--color-accent) 62%, var(--color-surface))', 'color-mix(in srgb, var(--color-accent) 40%, var(--color-surface))', 'color-mix(in srgb, var(--color-accent) 24%, var(--color-surface))', 'var(--color-surface-hover)'];

export function PieChart({ slices, centerLabel, formatValue = (v) => String(v) }: { slices: PieSlice[]; centerLabel?: string; formatValue?: (v: number) => string }) {
  const id = useId();
  const total = slices.reduce((a, s) => a + s.value, 0);
  if (total === 0) return null;
  const R = 15.9155;
  let offset = 25;
  return (
    <div className="chart-pie">
      <svg viewBox="0 0 42 42" role="img" aria-label={centerLabel}>
        <circle cx="21" cy="21" r={R} fill="none" stroke="var(--color-surface-muted)" strokeWidth="5" />
        {slices.map((s, i) => {
          const frac = (s.value / total) * 100;
          const el = (
            <circle
              key={`${id}-${i}`}
              className="chart-pie__slice"
              cx="21"
              cy="21"
              r={R}
              fill="none"
              stroke={RAMP[i % RAMP.length]}
              strokeWidth="5"
              strokeDasharray={`${frac} ${100 - frac}`}
              strokeDashoffset={offset}
              style={{ animationDelay: `${i * 60}ms` }}
            />
          );
          offset -= frac;
          return el;
        })}
        <text x="21" y="20" textAnchor="middle" dominantBaseline="central" className="chart-pie__center">
          {centerLabel ?? formatValue(total)}
        </text>
      </svg>
      <ul className="chart-legend">
        {slices.map((s, i) => (
          <li key={`${id}-l-${i}`}>
            <span className="chart-legend__dot" style={{ background: RAMP[i % RAMP.length] }} />
            <span className="chart-legend__label">{s.label}</span>
            <span className="chart-legend__value">{formatValue(s.value)}</span>
            <span className="chart-legend__pct">{Math.round((s.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
