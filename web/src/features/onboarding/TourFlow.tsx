import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button, FlowMark } from '../../design-system/components';
import './TourFlow.css';

export interface TourStep {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  /** Deep link for this step; the button opens the exact screen to configure. */
  route?: string;
  actionLabel?: string;
}

/**
 * One guided tour, game-style: a spotlight card over a dimmed desk, one step
 * at a time, progress always visible, back/next/skip, and a deep-link button
 * on every step that has a screen. The welcome tour and the new-role tutorial
 * are both this component with different steps, so they feel like one product.
 * The mark stands alone with no text beside it, as in loading.
 */
export function TourFlow({
  steps,
  stepOfKey,
  skipLabel,
  finishLabel,
  onOpen,
  onDone,
  initialIndex = 0,
  onIndexChange,
}: {
  steps: TourStep[];
  stepOfKey: string;
  skipLabel: string;
  finishLabel: string;
  /** Opens a step's route; the caller decides whether that ends the tour. */
  onOpen: (route: string) => void;
  /** Skip and finish both land here; the caller records completion. */
  onDone: () => void;
  /** Resume point when a deep link interrupted the tour. */
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const [index, setIndexState] = useState(initialIndex);
  const setIndex = (next: number | ((i: number) => number)) => {
    setIndexState((i) => {
      const value = typeof next === 'function' ? next(i) : next;
      onIndexChange?.(value);
      return value;
    });
  };
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[Math.min(index, steps.length - 1)]!;
  const last = index >= steps.length - 1;
  const rtl = i18n.language === 'ar';
  const BackIcon = rtl ? ArrowRight : ArrowLeft;
  const NextIcon = rtl ? ArrowLeft : ArrowRight;

  // Each step is announced and focused, so keyboard and screen-reader users
  // travel the same tour as everyone else.
  useEffect(() => {
    heading.current?.focus();
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(i + (rtl ? -1 : 1), steps.length - 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(i + (rtl ? 1 : -1), 0));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [rtl, steps.length]);

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label={step.title}>
      <div className="tour__card">
        <div className="tour__head">
          <FlowMark size={56} />
          <div className="tour__eyebrow">{step.eyebrow}</div>
          <div className="tour__count">{t(stepOfKey, { current: index + 1, total: steps.length })}</div>
        </div>
        <div
          className="tour__progress"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={index + 1}
          aria-label={t(stepOfKey, { current: index + 1, total: steps.length })}
        >
          <span style={{ inlineSize: `${((index + 1) / steps.length) * 100}%` }} />
        </div>
        <h1 className="tour__title" tabIndex={-1} ref={heading}>{step.title}</h1>
        <p className="tour__body">{step.body}</p>
        {step.route && step.actionLabel && (
          <Button variant="secondary" onClick={() => onOpen(step.route!)}>
            {step.actionLabel}
          </Button>
        )}
        <div className="tour__dots" aria-hidden="true">
          {steps.map((s, i) => (
            <span key={s.id} className={i === index ? 'tour__dot tour__dot--now' : 'tour__dot'} />
          ))}
        </div>
        <div className="tour__actions">
          <Button variant="ghost" onClick={onDone}>{skipLabel}</Button>
          <span className="tour__spacer" />
          {index > 0 && (
            <Button variant="secondary" icon={<BackIcon size={16} />} onClick={() => setIndex(index - 1)}>
              {t('common.back')}
            </Button>
          )}
          {last ? (
            <Button onClick={onDone}>{finishLabel}</Button>
          ) : (
            <Button icon={<NextIcon size={16} />} onClick={() => setIndex(index + 1)}>
              {t('common.next')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
