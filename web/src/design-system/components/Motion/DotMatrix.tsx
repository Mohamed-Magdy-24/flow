import { useMemo, type CSSProperties } from 'react';
import './Motion.css';

export interface DotCell {
  x: number;
  y: number;
  /** Ink is the shape; faint is the part of it still ahead; accent marks the live point. */
  tone?: 'ink' | 'accent' | 'faint';
}

interface Props {
  rows: number;
  cols: number;
  cells: DotCell[];
  label: string;
  /** Changing this string re-forms the field, so a new state assembles instead of sitting there. */
  signature?: string;
  gap?: number;
  radius?: number;
  className?: string;
}

/**
 * A dot-matrix field: a regular grid of muted dots with a lit subset that forms a shape. The lit
 * dots assemble on mount with a staggered ease-out and re-form whenever the shape changes.
 */
export function DotMatrix({ rows, cols, cells, label, signature = '', gap = 9, radius = 2, className }: Props) {
  const lit = useMemo(() => new Set(cells.map((c) => `${c.x}:${c.y}`)), [cells]);
  const width = Math.max(1, (cols - 1) * gap);
  const height = Math.max(1, (rows - 1) * gap);
  return (
    <svg
      className={['dm', className].filter(Boolean).join(' ')}
      viewBox={`-${radius * 2} -${radius * 2} ${width + radius * 4} ${height + radius * 4}`}
      role="img"
      aria-label={label}
      preserveAspectRatio="xMidYMid meet"
    >
      <g className="dm__grid" aria-hidden="true">
        {Array.from({ length: rows }, (_, y) =>
          Array.from({ length: cols }, (_, x) =>
            lit.has(`${x}:${y}`) ? null : <circle key={`m-${x}-${y}`} className="dm__dot dm__dot--muted" cx={x * gap} cy={y * gap} r={radius} />,
          ),
        )}
      </g>
      <g className="dm__shape" key={signature}>
        {cells.map((cell, i) => (
          <circle
            key={`s-${cell.x}-${cell.y}`}
            className={cell.tone === 'accent' ? 'dm__dot dm__dot--accent' : cell.tone === 'faint' ? 'dm__dot dm__dot--faint' : 'dm__dot dm__dot--ink'}
            cx={cell.x * gap}
            cy={cell.y * gap}
            r={radius + (cell.tone === 'accent' ? 1.1 : 0.5)}
            style={{ '--i': i } as CSSProperties}
          />
        ))}
      </g>
    </svg>
  );
}
