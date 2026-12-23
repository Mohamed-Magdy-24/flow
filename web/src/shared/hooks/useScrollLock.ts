import { useEffect } from 'react';

/**
 * Locks page scroll while something modal is open (dialog, phone drawer), so the
 * background cannot move behind it. Reference-counted: stacked overlays each hold
 * a lock and the page only moves again when the last one closes. The overlay
 * itself keeps its own overflow, so content taller than the screen still scrolls
 * inside it. Scrollbar width is compensated so locking never shifts the layout.
 */
let locks = 0;
let previousOverflow = '';
let previousPaddingInlineEnd = '';

export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    if (locks === 0) {
      const body = document.body;
      previousOverflow = body.style.overflow;
      previousPaddingInlineEnd = body.style.paddingInlineEnd;
      const scrollbar = window.innerWidth - document.documentElement.clientWidth;
      body.style.overflow = 'hidden';
      if (scrollbar > 0) body.style.paddingInlineEnd = `${scrollbar}px`;
      body.dataset.scrollLocked = 'true';
    }
    locks += 1;
    return () => {
      locks -= 1;
      if (locks === 0) {
        document.body.style.overflow = previousOverflow;
        document.body.style.paddingInlineEnd = previousPaddingInlineEnd;
        delete document.body.dataset.scrollLocked;
      }
    };
  }, [active]);
}
