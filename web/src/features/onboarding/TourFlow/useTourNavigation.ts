import { useCallback, useEffect, useRef } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import type { TourStep } from './tourChips';

export interface TourFlowProps {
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
}

/** Tour position, keyboard travel and step focus; rendering stays in TourFlow. */
export function useTourNavigation({ steps, initialIndex = 0, onIndexChange, rtl }: {
  steps: TourStep[];
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
  rtl: boolean;
}) {
  const { state, setter } = useViewModelState({ index: initialIndex });
  const { index } = state; const setIndexState = setter('index');
  const setIndex = useCallback(
    (next: number | ((i: number) => number)) => {
      setIndexState((i) => {
        const value = typeof next === 'function' ? next(i) : next;
        onIndexChange?.(value);
        return value;
      });
    },
    [onIndexChange, setIndexState],
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[Math.min(index, steps.length - 1)]!;
  const last = index >= steps.length - 1;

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

  return { index, setIndex, heading, step, last };
}
