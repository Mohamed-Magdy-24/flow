import { useEffect, useRef } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';

/**
 * The drawn width of a chart, measured rather than guessed: an SVG scaled by its viewBox draws text at
 * whatever size the box happens to be, which is how a chart ends up with 6px labels on a wide screen.
 */
export function useChartWidth<T extends HTMLElement>(fallback = 560) {
  const ref = useRef<T | null>(null);
  const { state, setter } = useViewModelState({ width: fallback });
  const { width } = state; const setWidth = setter('width');
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // No observer (an older engine, or a test renderer): the fallback width draws a correct chart.
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect.width ?? 0);
      if (next > 0) setWidth(next);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [setWidth]);
  return { ref, width };
}

/** Round tick values a reader can hold in their head: 1, 2, 5 and their tens. */
export function niceTicks(max: number, count = 4): number[] {
  if (!Number.isFinite(max) || max <= 0) return [0, 1];
  const rough = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? rough;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}
