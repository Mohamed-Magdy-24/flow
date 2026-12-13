import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

const supported = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function';

/** True when the reader asked their system for less motion. Every motion component reads this. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => (supported() ? window.matchMedia(QUERY).matches : false));
  useEffect(() => {
    if (!supported()) return;
    const list = window.matchMedia(QUERY);
    const on = () => setReduced(list.matches);
    on();
    list.addEventListener('change', on);
    return () => list.removeEventListener('change', on);
  }, []);
  return reduced;
}
