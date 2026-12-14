interface Props {
  values: number[];
  width?: number;
  height?: number;
}

/** A trend with no axis: only the shape, for a tile that already prints its number. */
export function Sparkline({ values, width = 96, height = 28 }: Props) {
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = width / Math.max(values.length - 1, 1);
  const pts = values.map((v, i) => `${(i * stepX).toFixed(1)},${(3 + (1 - (v - min) / span) * (height - 6)).toFixed(1)}`);
  return (
    <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
      <polyline className="sparkline__line" points={pts.join(' ')} fill="none" />
      <polygon className="sparkline__fill" points={`0,${height} ${pts.join(' ')} ${width},${height}`} />
    </svg>
  );
}
