import { describe, expect, it, vi } from 'vitest';
import { applyThemeMorph } from './theme-morph';

describe('applyThemeMorph (#33)', () => {
  it('first apply is instant, a later change morphs via view transition', () => {
    const root = document.createElement('html');
    const start = vi.fn((update: () => void) => update());
    Object.assign(document, { startViewTransition: start });
    try {
      applyThemeMorph(root, 'light', 'steel');
      expect(start).not.toHaveBeenCalled();
      expect(root.dataset.theme).toBe('light');

      applyThemeMorph(root, 'dark', 'steel');
      expect(start).toHaveBeenCalledTimes(1);
      expect(root.dataset.theme).toBe('dark');

      // Same look again: no morph, no churn.
      applyThemeMorph(root, 'dark', 'steel');
      expect(start).toHaveBeenCalledTimes(1);
    } finally {
      Reflect.deleteProperty(document, 'startViewTransition');
    }
  });

  it('without view transitions the swap is instant, as before', () => {
    const root = document.createElement('html');
    root.dataset.theme = 'light';
    root.dataset.accent = 'steel';
    applyThemeMorph(root, 'reference', 'clay');
    expect(root.dataset.theme).toBe('reference');
    expect(root.dataset.accent).toBe('clay');
  });
});
