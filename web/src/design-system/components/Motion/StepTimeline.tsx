import type { ReactNode } from 'react';
import type { CSSProperties } from 'react';
import './Motion.css';

export type TimelineState = 'done' | 'current' | 'todo';

export interface TimelineStep {
  id: string;
  label: string;
  /** Where the run stands after this step, as a percentage of the whole cycle. */
  percent: number;
  state: TimelineState;
  /** Who decided it and when, for the step the paper stands at now. A node, so a date in it can
   *  be its own isolated run rather than words inside the sentence. */
  caption?: ReactNode;
}

interface Props {
  steps: TimelineStep[];
  label: string;
  projectionLabel: string;
}

/**
 * The paper's live position on its own stages: a marker per stage, the percentage reached above
 * each one, the filled run up to where the paper stands now and a dashed projection of what is
 * still to come. There is no play, no scrubber and no replay: the fill, the thumb and the caption
 * always show the real state, and when the paper moves to its next stage they travel there.
 */
export function StepTimeline({ steps, label, projectionLabel }: Props) {
  if (steps.length === 0) return null;
  const current = steps.findIndex((s) => s.state === 'current');
  const done = steps.map((s) => s.state).lastIndexOf('done');
  const cursor = current >= 0 ? current : done >= 0 ? done : 0;
  const focused = steps[cursor]!;
  const reached = Math.min(100, Math.max(0, focused.percent));

  return (
    <div className="st">
      <div className="st__badges" aria-hidden="true">
        {steps.map((step, i) => (
          <span
            key={step.id}
            className={['st__badge', `st__badge--${step.state}`, i === cursor && 'st__badge--focus'].filter(Boolean).join(' ')}
            style={{ insetInlineStart: `${step.percent}%`, '--i': i } as CSSProperties}
          >
            {step.percent}%
          </span>
        ))}
      </div>
      <div className="st__track" aria-hidden="true">
        <span className="st__fill" style={{ inlineSize: `${reached}%` }} />
        <span className="st__projection" style={{ insetInlineStart: `${reached}%`, inlineSize: `${100 - reached}%` }} />
        {steps.map((step) => (
          <span
            key={step.id}
            className={['st__marker', `st__marker--${step.state}`].filter(Boolean).join(' ')}
            style={{ insetInlineStart: `${step.percent}%` }}
          />
        ))}
        <span className="st__thumb" style={{ insetInlineStart: `${reached}%` }} />
      </div>
      <div className="st__foot">
        <p className="st__caption" aria-live="polite">
          <strong>{focused.label}</strong>
          {focused.caption ? <span className="st__caption-text">{focused.caption}</span> : null}
        </p>
        <span className="st__projection-label">{projectionLabel}</span>
      </div>
      <span className="sr-only" role="status">{label}</span>
    </div>
  );
}
