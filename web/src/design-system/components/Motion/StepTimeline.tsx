import type { ReactNode } from 'react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import './Motion.css';

export type TimelineState = 'done' | 'current' | 'todo';

export interface TimelineStep {
  id: string;
  label: string;
  /** Where the run stands after this step, as a percentage of the whole cycle. */
  percent: number;
  state: TimelineState;
  /** Who decided it and when, for the step the reader is looking at. A node, so a date in it can be
   *  its own isolated run rather than words inside the sentence. */
  caption?: ReactNode;
}

interface Props {
  steps: TimelineStep[];
  label: string;
  projectionLabel: string;
  playLabel: string;
  pauseLabel: string;
  scrubLabel: string;
}

const WALK_MS = 900;

/**
 * The document walking its own stages: a horizontal run with a marker per stage, the percentage
 * reached above each one, a dashed projection of what is still to come, a scrubber and a play
 * control that steps the reader through the sequence.
 */
export function StepTimeline({ steps, label, projectionLabel, playLabel, pauseLabel, scrubLabel }: Props) {
  const start = useMemo(() => {
    const current = steps.findIndex((s) => s.state === 'current');
    if (current >= 0) return current;
    const done = steps.map((s) => s.state).lastIndexOf('done');
    return done >= 0 ? done : 0;
  }, [steps]);
  const [cursor, setCursor] = useState(start);
  const [playing, setPlaying] = useState(false);

  useEffect(() => setCursor(start), [start]);

  useEffect(() => {
    if (!playing || steps.length === 0) return;
    const timer = window.setInterval(() => {
      setCursor((c) => {
        if (c >= steps.length - 1) {
          setPlaying(false);
          return c;
        }
        return c + 1;
      });
    }, WALK_MS);
    return () => window.clearInterval(timer);
  }, [playing, steps.length]);

  if (steps.length === 0) return null;
  const focused = steps[Math.min(cursor, steps.length - 1)]!;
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
      <input
        className="st__scrub"
        type="range"
        min={0}
        max={steps.length - 1}
        step={1}
        value={cursor}
        aria-label={scrubLabel}
        onChange={(e) => {
          setPlaying(false);
          setCursor(Number(e.target.value));
        }}
      />
      <div className="st__foot">
        <button type="button" className="st__play" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>
          <span className={playing ? 'st__play-icon st__play-icon--pause' : 'st__play-icon'} aria-hidden="true" />
          {playing ? pauseLabel : playLabel}
        </button>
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
