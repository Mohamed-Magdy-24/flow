import type * as React from 'react';
import './FlowMark.css';

/**
 * The Flow mark: one paper at the centre, eight stages around it, every stage joined to the paper.
 * It is the product in one drawing — a document travelling its cycle — so it is both the logo and
 * the loading state. One geometry, drawn once here; the logo holds still and the loader breathes.
 *
 * Colour is never written into the drawing: ink, muted and accent are theme roles, so the mark
 * follows whichever theme and accent the account wears, light or dark, with no second asset.
 * The SVG is static markup built by this component — no injected markup, no external reference.
 */

const CARDINALS = [
  { cx: 60, cy: 14 },
  { cx: 106, cy: 60 },
  { cx: 60, cy: 106 },
  { cx: 14, cy: 60 },
] as const;

const DIAGONALS = [
  { cx: 27.5, cy: 27.5 },
  { cx: 92.5, cy: 27.5 },
  { cx: 92.5, cy: 92.5 },
  { cx: 27.5, cy: 92.5 },
] as const;

/** Where each joining line stops: at the paper's edge, never under it. */
const CARDINAL_EDGES = [
  { x1: 60, y1: 20.5, x2: 60, y2: 38 },
  { x1: 99.5, y1: 60, x2: 78, y2: 60 },
  { x1: 60, y1: 99.5, x2: 60, y2: 82 },
  { x1: 20.5, y1: 60, x2: 42, y2: 60 },
] as const;

const DIAGONAL_EDGES = [
  { x1: 30.7, y1: 30.7, x2: 43.5, y2: 43.5 },
  { x1: 89.3, y1: 30.7, x2: 76.5, y2: 43.5 },
  { x1: 89.3, y1: 89.3, x2: 76.5, y2: 76.5 },
  { x1: 30.7, y1: 89.3, x2: 43.5, y2: 76.5 },
] as const;

function MarkDrawing({ animated }: { animated: boolean }) {
  return (
    <svg
      className={animated ? 'flow-mark flow-mark--animated' : 'flow-mark'}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      {DIAGONAL_EDGES.map((edge, i) => (
        <line key={`d${i}`} className="flow-mark__edge flow-mark__edge--diagonal" {...edge} />
      ))}
      {CARDINAL_EDGES.map((edge, i) => (
        <line key={`c${i}`} className="flow-mark__edge flow-mark__edge--cardinal" {...edge} />
      ))}
      {/* The paper: outlined, folded corner at the top end side, accent point at its centre. */}
      <path
        className="flow-mark__paper"
        d="M46 38h20l12 12v28a4 4 0 0 1-4 4H46a4 4 0 0 1-4-4V42a4 4 0 0 1 4-4Z"
      />
      <path className="flow-mark__fold" d="M66 38v12h12" />
      <circle className="flow-mark__ring" cx="60" cy="60" r="6" />
      <circle className="flow-mark__point" cx="60" cy="60" r="5" />
      {DIAGONALS.map((node, i) => (
        <circle key={`dn${i}`} className="flow-mark__node flow-mark__node--diagonal" r="4.5" {...node} />
      ))}
      {CARDINALS.map((node, i) => (
        <circle key={`cn${i}`} className="flow-mark__node flow-mark__node--cardinal" r="6.5" {...node} />
      ))}
    </svg>
  );
}

/** The logo. Decorative beside the product name; `label` names it when it stands alone. */
export function FlowMark({ size = 32, label, className }: { size?: number; label?: string; className?: string }) {
  const style = { '--mark-size': `${size}px` } as React.CSSProperties;
  if (!label) {
    return (
      <span className={className ? `flow-mark-wrap ${className}` : 'flow-mark-wrap'} style={style} aria-hidden="true">
        <MarkDrawing animated={false} />
      </span>
    );
  }
  return (
    <span
      className={className ? `flow-mark-wrap ${className}` : 'flow-mark-wrap'}
      style={style}
      role="img"
      aria-label={label}
    >
      <MarkDrawing animated={false} />
    </span>
  );
}

/**
 * The loading state: the same mark breathing — cardinal stages grow while the diagonal ones
 * shrink, then the reverse, and the paper's point opens from a filled dot into a ring and back.
 * `screen` fills the viewport (app start, session restore); `inline` sits inside a plate.
 * Without a label it is decoration inside a status region that already speaks (SkeletonRows).
 */
export function LoadingMark({
  label,
  variant = 'inline',
  size,
}: {
  label?: string;
  variant?: 'screen' | 'inline';
  size?: number;
}) {
  // One size language with mobile: 96 full screen, 64 inside a plate.
  const markSize = size ?? (variant === 'screen' ? 96 : 64);
  const body = (
    <>
      <span className="flow-mark-wrap" style={{ '--mark-size': `${markSize}px` } as React.CSSProperties} aria-hidden="true">
        <MarkDrawing animated />
      </span>
      {variant === 'screen' && label ? <span className="loading-mark__label">{label}</span> : null}
    </>
  );
  if (!label) return <div className={`loading-mark loading-mark--${variant}`} aria-hidden="true">{body}</div>;
  return (
    <div className={`loading-mark loading-mark--${variant}`} role="status" aria-label={label}>
      {body}
    </div>
  );
}
