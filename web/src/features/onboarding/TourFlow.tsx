import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, PenLine, Radar, type LucideIcon } from 'lucide-react';
import { Button, LoadingMark } from '../../design-system/components';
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
 * The floating status chips around the stage. Decoration that names what the
 * step is about — a paper live in its cycle, signed, approved, or scoped to
 * its locations — never information the title and body do not already carry,
 * so the stage stays hidden from assistive tech.
 */
type TourChip = 'live' | 'signed' | 'approved' | 'locations';

const CHIP_ICON: Record<TourChip, LucideIcon> = {
  live: Radar,
  signed: PenLine,
  approved: CheckCircle2,
  locations: MapPin,
};

const CHIP_LABEL: Record<TourChip, string> = {
  live: 'tour.chip.live',
  signed: 'tour.chip.signed',
  approved: 'tour.chip.approved',
  locations: 'tour.chip.locations',
};

/** Chips per step id (onboarding steps and guide entries share this tour). */
const CHIPS_BY_STEP: Record<string, readonly TourChip[]> = {
  welcome: ['live', 'signed', 'approved'],
  intro: ['live', 'approved', 'signed'],
  cycle: ['live', 'approved', 'signed'],
  cycles: ['live', 'approved', 'signed'],
  privacy: ['locations', 'live', 'approved'],
  location: ['locations', 'live', 'approved'],
  locations: ['locations', 'approved', 'live'],
  departments: ['locations', 'live', 'approved'],
  usersRoles: ['locations', 'approved', 'live'],
  users: ['locations', 'approved', 'live'],
  roles: ['locations', 'approved', 'signed'],
  access: ['locations', 'approved', 'live'],
  paperPermissions: ['locations', 'signed', 'approved'],
  documentTypesCycles: ['approved', 'signed', 'live'],
  documentTypes: ['signed', 'approved', 'live'],
  signatures: ['signed', 'approved', 'live'],
  approvals: ['approved', 'signed', 'live'],
  integrations: ['live', 'signed', 'approved'],
  portal: ['live', 'signed', 'approved'],
  tracking: ['live', 'approved', 'signed'],
  monitoring: ['live', 'approved', 'locations'],
  archive: ['signed', 'approved', 'locations'],
  ready: ['approved', 'signed', 'live'],
};

const CHIP_ROTATION: readonly TourChip[] = ['live', 'signed', 'approved', 'locations'];

function chipsFor(stepId: string, index: number): readonly TourChip[] {
  return (
    CHIPS_BY_STEP[stepId] ??
    [0, 1, 2].map((offset) => CHIP_ROTATION[(index + offset) % CHIP_ROTATION.length]!)
  );
}

/**
 * One guided tour, Aurora Glass: a light glass card floating on an aurora
 * wash drawn from the theme's own accent and meaning colours, so every theme
 * and accent wears it without a second sheet. The stage at the top is the
 * product in one drawing — the animated document with its orbit of stages
 * (the loading mark, large) ringed by floating status chips for the step.
 * Skip sits in the top corner, back opposite it, the title and body are
 * centred, progress is a row of pills, and Next is one full-width pill.
 * The welcome tour and the new-role tutorial are both this component with
 * different steps, so they feel like one product.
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
  const setIndex = useCallback(
    (next: number | ((i: number) => number)) => {
      setIndexState((i) => {
        const value = typeof next === 'function' ? next(i) : next;
        onIndexChange?.(value);
        return value;
      });
    },
    [onIndexChange],
  );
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
  }, [rtl, steps.length, setIndex]);

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label={step.title}>
      <div className="tour__aurora" aria-hidden="true">
        <span className="tour__blob tour__blob--accent" />
        <span className="tour__blob tour__blob--info" />
        <span className="tour__blob tour__blob--success" />
      </div>
      <div className="tour__card">
        {index > 0 && (
          <Button
            variant="ghost"
            className="tour__corner tour__corner--back"
            icon={<BackIcon size={16} />}
            onClick={() => setIndex(index - 1)}
          >
            {t('common.back')}
          </Button>
        )}
        <Button variant="ghost" className="tour__corner tour__corner--skip" onClick={onDone}>
          {skipLabel}
        </Button>

        <div className="tour__stage" aria-hidden="true">
          <span className="tour__ring tour__ring--outer" />
          <span className="tour__ring tour__ring--inner" />
          <LoadingMark size={176} />
          {chipsFor(step.id, index).map((chip, i) => {
            const ChipIcon = CHIP_ICON[chip];
            return (
              <span key={`${step.id}-${chip}`} className={`tour__chip tour__chip--${chip} tour__chip--pos-${i}`}>
                <ChipIcon size={14} />
                {t(CHIP_LABEL[chip])}
              </span>
            );
          })}
        </div>

        <div className="tour__eyebrow">{step.eyebrow}</div>
        <div className="tour__count">{t(stepOfKey, { current: index + 1, total: steps.length })}</div>

        <div className="tour__copy" key={step.id}>
          <h1 className="tour__title" tabIndex={-1} ref={heading}>{step.title}</h1>
          <p className="tour__body">{step.body}</p>
        </div>

        {step.route && step.actionLabel && (
          <Button variant="secondary" className="tour__open" onClick={() => onOpen(step.route!)}>
            {step.actionLabel}
          </Button>
        )}

        <div
          className="tour__dots"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={index + 1}
          aria-label={t(stepOfKey, { current: index + 1, total: steps.length })}
        >
          {steps.map((s, i) => (
            <span
              key={s.id}
              aria-hidden="true"
              className={
                i === index ? 'tour__dot tour__dot--now' : i < index ? 'tour__dot tour__dot--done' : 'tour__dot'
              }
            />
          ))}
        </div>

        {last ? (
          <Button fullWidth className="tour__next" onClick={onDone}>{finishLabel}</Button>
        ) : (
          <Button fullWidth className="tour__next" onClick={() => setIndex(index + 1)}>
            {t('common.next')}
            <NextIcon size={16} aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}
