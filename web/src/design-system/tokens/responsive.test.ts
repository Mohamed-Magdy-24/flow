import { describe, expect, it } from 'vitest';

import spacing from './spacing.css?inline';
import typography from './typography.css?inline';
import phone from './phone.css?inline';
import skeleton from '../components/Skeleton/Skeleton.css?inline';

/**
 * The responsive frame is a token contract: fluid steps land on the drawn scale at both ends,
 * and a finger gets its target at any width. These read the token files the way a screen does,
 * so a value typed back to a fixed size fails here instead of on a tablet.
 */
describe('responsive tokens', () => {
  it('frame spacing is fluid between the phone and desktop steps', () => {
    expect(spacing).toContain('--page-pad-inline: clamp(var(--space-4), 3vw, var(--space-6))');
    expect(spacing).toContain('--card-pad: clamp(var(--space-4), 2.5vw, var(--space-5))');
    expect(spacing).toContain('--sidebar-width: clamp(13.5rem, 16vw, 15rem)');
  });

  it('figure type is fluid and lands on the old steps', () => {
    expect(typography).toContain('--text-display: clamp(1.75rem, 1.35rem + 1.6vw, 2.25rem)');
    expect(typography).toContain('--text-hero: clamp(2.25rem, 1.6rem + 2.6vw, 3rem)');
  });

  it('touch targets follow the pointer, not only the width', () => {
    expect(spacing).toContain('@media (pointer: coarse)');
    expect(phone).toContain('@media (max-width: 900px), (pointer: coarse)');
  });

  it('the loading shimmer holds still under reduced motion', () => {
    expect(skeleton).toContain('var(--duration-shimmer)');
    expect(skeleton).toContain('@media (prefers-reduced-motion: reduce)');
  });
});
