import { useEffect, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/**
 * A number counting up to its value with an ease-out curve. Reduced motion, or a browser without
 * animation frames, lands on the value immediately.
 */
export function useCountUp(target: number, durationMs = 900): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(() => (reduced ? target : 0));
  useEffect(() => {
    if (reduced || typeof requestAnimationFrame !== 'function' || !Number.isFinite(target)) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      setValue(target * easeOut(progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs, reduced]);
  return value;
}
