import { useEffect, type RefObject } from 'react';
import { useViewModelState } from './useViewModelState';

export interface ScrollIndicator {
  visible: boolean;
  top: number;
  left: number;
  height: number;
}

/**
 * Where a drawn scrollbar belongs for a scrolling element, in viewport coordinates.
 *
 * The rail draws its own bar because a platform with overlay scrollbars keeps the native one
 * invisible until the element is being scrolled: a menu cut off at the edge with nothing to say so
 * reads as a broken menu. Where the native bar does take space (a classic desktop scrollbar), this
 * reports nothing and lets the platform draw its own, so the rail never carries two bars.
 */
export function useScrollIndicator(ref: RefObject<HTMLElement | null>): ScrollIndicator {
  const { state, patch: patchIndicator } = useViewModelState<ScrollIndicator>({ visible: false, top: 0, left: 0, height: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const over = el.scrollHeight - el.clientHeight;
      const style = getComputedStyle(el);
      const gutter = el.offsetWidth - el.clientWidth - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
      if (over <= 1 || gutter > 3) {
        patchIndicator({ visible: false });
        return;
      }
      const rect = el.getBoundingClientRect();
      const track = el.clientHeight;
      const height = Math.max(28, Math.round((track / el.scrollHeight) * track));
      const top = Math.round(rect.top + (el.scrollTop / over) * (track - height));
      const rtl = style.direction === 'rtl';
      const left = Math.round(rtl ? rect.left + 2 : rect.right - 7);
      patchIndicator({ visible: true, top, left, height });
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      el.removeEventListener('scroll', measure);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [ref, patchIndicator]);

  return state;
}
