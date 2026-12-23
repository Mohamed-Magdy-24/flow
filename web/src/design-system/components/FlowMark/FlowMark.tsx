import type * as React from 'react';
import './FlowMark.css';

/**
 * The Flow mark (Aurora Glass): one paper at the centre — folded accent corner, three muted
 * text lines, an accent check badge on its bottom edge — inside two orbit rings, a faint
 * solid outer ring carrying eight stage nodes and a dashed accent inner ring, every stage
 * joined to the paper by a faint spoke. It is the product in one drawing — a document
 * travelling its cycle and landing approved — so it is both the logo and the loading state.
 * One geometry, drawn once here; the logo holds still and the loader orbits: each stage in
 * turn sends an accent pulse down a spoke that draws itself to the paper, and the stage
 * wakes as its pulse lands.
 *
 * Colour is never written into the drawing: surface, ink, muted and accent are theme roles,
 * so the mark follows whichever theme and accent the account wears, light or dark, with no
 * second asset. The SVG is static markup built by this component — no injected markup, no
 * external reference, and no text anywhere in it.
 */

/**
 * The eight stages clockwise from the top, each with the spoke that joins it to the paper
 * (node end first) and the travel of its accent pulse from the node to the paper's edge.
 * Cardinals are the larger glass nodes with an ink dot; diagonals are smaller, and the
 * top-end diagonal is the one accent node.
 */
const STAGES = [
  { cx: 60, cy: 14, r: 6.5, kind: 'cardinal', x1: 60, y1: 20.5, x2: 60, y2: 38, tx: 0, ty: 24 },
  { cx: 92.5, cy: 27.5, r: 4.5, kind: 'accent', x1: 89.3, y1: 30.7, x2: 76.5, y2: 43.5, tx: -16, ty: 16 },
  { cx: 106, cy: 60, r: 6.5, kind: 'cardinal', x1: 99.5, y1: 60, x2: 78, y2: 60, tx: -28, ty: 0 },
  { cx: 92.5, cy: 92.5, r: 4.5, kind: 'diagonal', x1: 89.3, y1: 89.3, x2: 76.5, y2: 76.5, tx: -16, ty: -16 },
  { cx: 60, cy: 106, r: 6.5, kind: 'cardinal', x1: 60, y1: 99.5, x2: 60, y2: 82, tx: 0, ty: -24 },
  { cx: 27.5, cy: 92.5, r: 4.5, kind: 'diagonal', x1: 30.7, y1: 89.3, x2: 43.5, y2: 76.5, tx: 16, ty: -16 },
  { cx: 14, cy: 60, r: 6.5, kind: 'cardinal', x1: 20.5, y1: 60, x2: 42, y2: 60, tx: 28, ty: 0 },
  { cx: 27.5, cy: 27.5, r: 4.5, kind: 'diagonal', x1: 30.7, y1: 30.7, x2: 43.5, y2: 43.5, tx: 16, ty: 16 },
] as const;

/** The paper's three muted text lines, shortening as they descend toward the check badge. */
const TEXT_LINES = [
  { x1: 50, x2: 70, y: 54 },
  { x1: 50, x2: 65, y: 60 },
  { x1: 50, x2: 58, y: 66 },
] as const;

function MarkDrawing({ animated }: { animated: boolean }) {
  return (
    <svg
      className={animated ? 'flow-mark flow-mark--animated' : 'flow-mark'}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      {/* The rings, spokes and stages orbit the paper as one; the paper holds still. */}
      <g className="flow-mark__orbit">
        <circle className="flow-mark__ring-outer" cx="60" cy="60" r="46" />
        <circle className="flow-mark__ring-inner" cx="60" cy="60" r="33" />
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
          <g key={`n${i}`} className={`flow-mark__node flow-mark__node--${stage.kind} flow-mark__step--${i}`}>
            <circle className="flow-mark__node-disc" cx={stage.cx} cy={stage.cy} r={stage.r} />
            {stage.kind === 'cardinal' ? (
              <circle className="flow-mark__node-dot" cx={stage.cx} cy={stage.cy} r="2.2" />
            ) : null}
          </g>
        ))}
      </g>
      {/* The paper: surface fill, accent-filled folded corner at the top end side. */}
      <path
        className="flow-mark__paper"
        d="M46 38h20l12 12v28a4 4 0 0 1-4 4H46a4 4 0 0 1-4-4V42a4 4 0 0 1 4-4Z"
      />
      <path className="flow-mark__fold-fill" d="M66 38l12 12H66Z" />
      <path className="flow-mark__fold" d="M66 38v12h12M66 38l12 12" />
      {TEXT_LINES.map((line, i) => (
        <line key={`t${i}`} className="flow-mark__text-line" x1={line.x1} y1={line.y} x2={line.x2} y2={line.y} />
      ))}
      {/* The check badge sits on the paper's bottom edge, centre; its ring is the pulse. */}
      <circle className="flow-mark__ring" cx="60" cy="82" r="9" />
      <g className="flow-mark__check">
        <circle className="flow-mark__check-disc" cx="60" cy="82" r="9" />
        <path className="flow-mark__check-mark" d="M55.5 82.2l3.2 3.2 5.8-6.2" />
      </g>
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
 * The loading state: the rings and stages orbit the paper a quarter turn per loop while,
 * clockwise from the top, each spoke draws itself to the paper under a travelling accent
 * pulse and its stage wakes as the pulse lands; the check badge pulses at the paper's foot.
 * The quarter turn maps the ring onto itself, so the loop is seamless.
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
    </>
  );
  if (!label) return <div className={`loading-mark loading-mark--${variant}`} aria-hidden="true">{body}</div>;
  return (
    <div className={`loading-mark loading-mark--${variant}`} role="status" aria-label={label}>
      {body}
    </div>
  );
}
