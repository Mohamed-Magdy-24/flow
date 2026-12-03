import './Chart.css';
import { useId } from 'react';

export interface PieSlice {
  label: string;
  value: number;
}

const PALETTE = ['#8b8b96', '#5f5f6b', '#b9b9c2', '#3f3f47', '#d8d8de', '#6f6f7a', '#2c2c32', '#a0a0aa'];

/** Donut chart with a legend, sized from its container. */
export function PieChart({ slices, centerLabel }: { slices: PieSlice[]; centerLabel?: string }) {
  const id = useId();
  const total = slices.reduce((a, s) => a + s.value, 0);
  if (total === 0) return null;
  const R = 15.9155; // circumference 100
  let offset = 25;
  return (
    <div className="chart-pie">
      <svg viewBox="0 0 42 42" role="img" aria-label={centerLabel}>
        <circle cx="21" cy="21" r={R} fill="none" stroke="var(--color-surface-hover)" strokeWidth="6" />
        {slices.map((s, i) => {
          const frac = (s.value / total) * 100;
          const el = (
            <circle
              key={`${id}-${i}`}
              cx="21" cy="21" r={R} fill="none"
              stroke={PALETTE[i % PALETTE.length]}
              strokeWidth="6"
              strokeDasharray={`${frac} ${100 - frac}`}
              strokeDashoffset={offset}
            />
          );
          offset -= frac;
          return el;
        })}
        <text x="21" y="21" textAnchor="middle" dominantBaseline="central" className="chart-pie__center">
          {centerLabel ?? String(total)}
        </text>
      </svg>
      <ul className="chart-legend">
        {slices.map((s, i) => (
          <li key={`${id}-l-${i}`}>
            <span className="chart-legend__dot" style={{ background: PALETTE[i % PALETTE.length] }} />
            <span className="chart-legend__label">{s.label}</span>
            <span className="chart-legend__value">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
