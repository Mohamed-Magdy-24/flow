export interface BarRow {
  label: string;
  value: number;
}

/** Horizontal bar list, widths relative to the largest value. */
export function BarChart({ rows }: { rows: BarRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="chart-bars">
      {rows.map((r) => (
        <li key={r.label} className="chart-bars__row">
          <span className="chart-bars__label">{r.label}</span>
          <span className="chart-bars__track">
            <span className="chart-bars__fill" style={{ inlineSize: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="chart-bars__value">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}
