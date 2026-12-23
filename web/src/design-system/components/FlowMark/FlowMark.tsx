import type * as React from 'react';
import './FlowMark.css';

/**
 * The Flow mark: one paper at the centre, eight stages around it, every stage joined to the paper.
 * It is the product in one drawing — a document travelling its cycle — so it is both the logo and
 * the loading state. One geometry, drawn once here; the logo holds still and the loader
 * orbits: each stage in turn sends an accent pulse down a line that draws itself to the
 * paper, and the stage wakes from muted to ink as its pulse lands.
 *
 * Colour is never written into the drawing: ink, muted and accent are theme roles, so the mark
 * follows whichever theme and accent the account wears, light or dark, with no second asset.
 * The SVG is static markup built by this component — no injected markup, no external reference.
 */

/**
 * The eight stages clockwise from the top, each with the line that joins it to the paper
 * (node end first) and the travel of its accent pulse from the node to the paper's edge.
 */
const STAGES = [
  { cx: 60, cy: 14, r: 6.5, kind: 'cardinal', x1: 60, y1: 20.5, x2: 60, y2: 38, tx: 0, ty: 24 },
  { cx: 92.5, cy: 27.5, r: 4.5, kind: 'diagonal', x1: 89.3, y1: 30.7, x2: 76.5, y2: 43.5, tx: -16, ty: 16 },
  { cx: 106, cy: 60, r: 6.5, kind: 'cardinal', x1: 99.5, y1: 60, x2: 78, y2: 60, tx: -28, ty: 0 },
  { cx: 92.5, cy: 92.5, r: 4.5, kind: 'diagonal', x1: 89.3, y1: 89.3, x2: 76.5, y2: 76.5, tx: -16, ty: -16 },
  { cx: 60, cy: 106, r: 6.5, kind: 'cardinal', x1: 60, y1: 99.5, x2: 60, y2: 82, tx: 0, ty: -24 },
  { cx: 27.5, cy: 92.5, r: 4.5, kind: 'diagonal', x1: 30.7, y1: 89.3, x2: 43.5, y2: 76.5, tx: 16, ty: -16 },
  { cx: 14, cy: 60, r: 6.5, kind: 'cardinal', x1: 20.5, y1: 60, x2: 42, y2: 60, tx: 28, ty: 0 },
  { cx: 27.5, cy: 27.5, r: 4.5, kind: 'diagonal', x1: 30.7, y1: 30.7, x2: 43.5, y2: 43.5, tx: 16, ty: 16 },
] as const;

function MarkDrawing({ animated }: { animated: boolean }) {
  return (
    <svg
      className={animated ? 'flow-mark flow-mark--animated' : 'flow-mark'}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      {/* The stages orbit the paper as one ring; the paper and its heart hold still. */}
      <g className="flow-mark__orbit">
        {STAGES.map((stage, i) => (
          <line
            key={`e${i}`}
            className={`flow-mark__edge flow-mark__step--${i}`}
            x1={stage.x1}
            y1={stage.y1}
            x2={stage.x2}
            y2={stage.y2}
            pathLength={100}
          />
        ))}
        {animated
          ? STAGES.map((stage, i) => (
              <circle
                key={`p${i}`}
                className={`flow-mark__pulse flow-mark__step--${i}`}
                cx={stage.cx}
                cy={stage.cy}
                r="2.6"
                style={{ '--tx': `${stage.tx}px`, '--ty': `${stage.ty}px` } as React.CSSProperties}
              />
            ))
          : null}
        {STAGES.map((stage, i) => (
          <circle
            key={`n${i}`}
            className={`flow-mark__node flow-mark__node--${stage.kind} flow-mark__step--${i}`}
            cx={stage.cx}
            cy={stage.cy}
            r={stage.r}
          />
        ))}
      </g>
      {/* The paper: outlined, folded corner at the top end side, accent point at its centre. */}
      <path
        className="flow-mark__paper"
        d="M46 38h20l12 12v28a4 4 0 0 1-4 4H46a4 4 0 0 1-4-4V42a4 4 0 0 1 4-4Z"
      />
      <path className="flow-mark__fold" d="M66 38v12h12" />
      <circle className="flow-mark__ring" cx="60" cy="60" r="6" />
      <circle className="flow-mark__point" cx="60" cy="60" r="5" />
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
 * The loading state: the stages orbit the paper a quarter turn per loop while, clockwise
 * from the top, each line draws itself to the paper under a travelling accent pulse and its
 * stage wakes from muted to ink; the accent heart pulses at the centre. The quarter turn
 * maps the ring onto itself, so the loop is seamless.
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
      {variant === 'screen' ? <span className="loading-mark__wordmark">Flow</span> : null}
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
