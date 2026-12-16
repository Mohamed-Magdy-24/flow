import { useEffect, useRef, useState } from 'react';

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/**
 * A number counting to its value with an ease-out curve. On a live change it counts from the
 * value already on screen to the new one, so a percentage that just moved is seen moving.
 * Only a browser without animation frames lands on the value immediately.
 */
export function useCountUp(target: number, durationMs = 900): number {
  const [value, setValue] = useState(0);
  const shown = useRef(0);
  useEffect(() => {
    if (typeof requestAnimationFrame !== 'function' || !Number.isFinite(target)) {
      shown.current = target;
      setValue(target);
      return;
    }
    const from = shown.current;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const next = from + (target - from) * easeOut(progress);
      shown.current = next;
      setValue(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);
  return value;
}
