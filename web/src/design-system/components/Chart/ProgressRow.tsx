interface Props {
  label: string;
  caption?: string;
  value: number;
  max: number;
  display: string;
}

/** One measure against the largest in its list: a track, a drawn bar and the number itself. */
export function ProgressRow({ label, caption, value, max, display }: Props) {
  const pct = max > 0 ? Math.max(1.5, Math.round((value / max) * 100)) : 0;
  return (
    <div className="prow">
      <div className="prow__meta">
        <span className="prow__label">{label}</span>
        {caption && <span className="prow__caption">{caption}</span>}
      </div>
      <div className="prow__track">
        <div className="prow__bar" style={{ inlineSize: `${pct}%` }} />
      </div>
      <span className="prow__value">{display}</span>
    </div>
  );
}
