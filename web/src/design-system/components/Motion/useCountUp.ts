import { useEffect, useRef } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/**
 * A number counting to its value with an ease-out curve. On a live change it counts from the
 * value already on screen to the new one, so a percentage that just moved is seen moving.
 * Only a browser without animation frames lands on the value immediately.
 */
export function useCountUp(target: number, durationMs = 900): number {
  const { state, setter } = useViewModelState({ value: 0 });
  const { value } = state; const setValue = setter('value');
  const shown = useRef(0);
  useEffect(() => {
    if (typeof requestAnimationFrame !== 'function' || !Number.isFinite(target)) {
      shown.current = target;
      setValue(target);
      return;
    }
    const from = shown.current;
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      // The frame timestamp is the clock: performance.now() can disagree with it
      // (jsdom, a busy main thread), which drove progress negative and the
      // numeral below zero. First frame starts the count; clamp both ends.
      if (start === null) start = now;
      const progress = Math.max(0, Math.min(1, (now - start) / durationMs));
      const next = from + (target - from) * easeOut(progress);
      shown.current = next;
      setValue(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs, setValue]);
  return value;
}
