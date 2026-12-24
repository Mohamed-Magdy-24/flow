import { useEffect, useRef } from 'react';

/** Trailing-edge debounce: rapid calls (typing in a search box) collapse into
 *  one invocation after `delayMs` of quiet, so a keystroke never becomes a
 *  request. The latest arguments win; a pending call is dropped on unmount. */
export function useDebouncedCallback<A extends unknown[]>(fn: (...args: A) => void, delayMs = 300): (...args: A) => void {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (...args: A) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { timer.current = null; latest.current(...args); }, delayMs);
  };
}
