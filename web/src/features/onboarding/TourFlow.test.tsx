import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TourFlow, type TourStep } from './TourFlow';

const lang = vi.hoisted(() => ({ current: 'en' }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: {[key: string]: unknown}) =>
      opts ? `${key} ${Object.values(opts).join(' ')}` : key,
    i18n: { language: lang.current },
  }),
}));

const steps: TourStep[] = [
  { id: 'welcome', eyebrow: 'Welcome', title: 'Welcome title', body: 'Welcome body' },
  { id: 'location', eyebrow: 'Setup', title: 'Location title', body: 'Location body', route: '/settings/locations', actionLabel: 'Open this step' },
  { id: 'signatures', eyebrow: 'Setup', title: 'Signature title', body: 'Signature body' },
];

function renderTour(overrides: Partial<Parameters<typeof TourFlow>[0]> = {}) {
  const props = {
    steps,
    stepOfKey: 'onboarding.stepOf',
    skipLabel: 'Skip for now',
    finishLabel: 'Finish',
    onOpen: vi.fn(),
    onDone: vi.fn(),
    ...overrides,
  };
  render(<TourFlow {...props} />);
  return props;
}

describe('Aurora Glass tour', () => {
  it('floats the step chips over the stage and keeps skip in the corner', () => {
    lang.current = 'en';
    const { onDone } = renderTour();
    expect(screen.getByText('tour.chip.live')).toBeTruthy();
    expect(screen.getByText('tour.chip.signed')).toBeTruthy();
    expect(screen.getByText('tour.chip.approved')).toBeTruthy();
    expect(screen.queryByText('tour.chip.locations')).toBeNull();
    // No back on the first step; skip is always reachable.
    expect(screen.queryByRole('button', { name: 'common.back' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('swaps chips per step, deep-links, and reports pill progress', () => {
    lang.current = 'en';
    const { onOpen } = renderTour();
    fireEvent.click(screen.getByRole('button', { name: /common\.next/ }));
    expect(screen.getByText('tour.chip.locations')).toBeTruthy();
    const progress = screen.getByRole('progressbar');
    expect(progress.getAttribute('aria-valuenow')).toBe('2');
    expect(progress.getAttribute('aria-valuemax')).toBe('3');
    fireEvent.click(screen.getByRole('button', { name: 'Open this step' }));
    expect(onOpen).toHaveBeenCalledWith('/settings/locations');
  });

  it('walks with the keyboard, back, and finishes on the last step', () => {
    lang.current = 'en';
    const { onDone } = renderTour();
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByText('Location title')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'common.back' }));
    expect(screen.getByText('Welcome title')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByText('Signature title')).toBeTruthy();
    expect(screen.getByText('tour.chip.signed')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('mirrors arrow keys in Arabic', () => {
    lang.current = 'ar';
    renderTour({ initialIndex: 1 });
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(screen.getByText('Signature title')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByText('Location title')).toBeTruthy();
  });
});
