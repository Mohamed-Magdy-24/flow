export interface BarRow {
  label: string;
  value: number;
  /** An optional caption under the label, such as the role that owns a stage. */
  caption?: string;
}

/**
 * Horizontal bars for a ranked list. The scale is the largest row, and every row prints its own
 * number, so a reader never has to measure a bar against an axis to know what it says.
 */
export function BarChart({ rows, formatValue = (v) => String(v) }: { rows: BarRow[]; formatValue?: (v: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="chart-bars">
      {rows.map((r) => (
        <li key={r.label} className="chart-bars__row">
          <span className="chart-bars__text">
            <span className="chart-bars__label">{r.label}</span>
            {r.caption ? <span className="chart-bars__caption">{r.caption}</span> : null}
          </span>
          <span className="chart-bars__track">
            <span className="chart-bars__fill" style={{ inlineSize: `${Math.max(1.5, (r.value / max) * 100)}%` }} />
          </span>
          <span className="chart-bars__value">{formatValue(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}
