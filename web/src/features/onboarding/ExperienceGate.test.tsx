import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExperienceGate } from './ExperienceGate';
import { GuidePage } from '../settings/GuidePage';

const auth = vi.hoisted(() => ({
  profile: null as null | {[key: string]: unknown},
  caps: [] as string[],
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: {[key: string]: unknown}) =>
      opts ? `${key} ${Object.values(opts).join(' ')}` : key,
    i18n: { language: 'en' },
  }),
}));
vi.mock('../../shared/auth/AuthContext', () => ({
  useAuth: () => ({
    profile: auth.profile,
    can: (action: string) => auth.caps.includes(action),
  }),
}));
vi.mock('../../shared/api/client', () => ({ api: vi.fn(async () => undefined) }));

const baseProfile = {
  id: 'u1', roles: ['standard_user'], effective: {}, integrations: { usable: 0 },
};

function renderGate(path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <ExperienceGate><div>desk</div></ExperienceGate>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  auth.profile = { ...baseProfile };
  auth.caps = [];
});

describe('first-login welcome', () => {
  it('shows welcome screens with next, then setup, and skip completes per user', () => {
    renderGate();
    expect(screen.getByText('onboarding.step.welcome.title')).toBeTruthy();
    expect(screen.queryByText('desk')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'common.next' }));
    expect(screen.getByText('onboarding.step.cycle.title')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'onboarding.skip' }));
    expect(screen.getByText('desk')).toBeTruthy();
    expect(localStorage.getItem('flow.onboarding.completed.u1')).toBe('1');
  });

  it('does not show again once completed on the account', () => {
    auth.profile = { ...baseProfile, onboardingCompletedAt: '2026-12-23T00:00:00Z' };
    renderGate();
    expect(screen.getByText('desk')).toBeTruthy();
  });

  it('replays from the Guide link even when completed', () => {
    auth.profile = { ...baseProfile, onboardingCompletedAt: '2026-12-23T00:00:00Z' };
    renderGate('/?onboarding=replay');
    expect(screen.getByText('onboarding.step.welcome.title')).toBeTruthy();
  });
});

describe('new-role notice and tutorial', () => {
  it('announces a grant detected after the baseline and walks its screens', () => {
    localStorage.setItem('flow.onboarding.completed.u1', '1');
    localStorage.setItem(
      'flow.roleSnapshot.u1',
      JSON.stringify({ roles: ['standard_user'], capabilities: [] }),
    );
    auth.profile = {
      ...baseProfile,
      roles: ['standard_user', 'accounts_admin'],
      effective: { manageSites: true },
    };
    auth.caps = ['manageSites'];
    renderGate();
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText(/roleTutorial.noticeBody/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'roleTutorial.start' }));
    expect(screen.getByText('roleTutorial.intro.title')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'common.next' }));
    // First unlocked screen in catalogue order: departments, deep-linked.
    expect(screen.getByText('guide.entry.departments.title')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'guide.entry.departments.action' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'roleTutorial.skip' }));
    expect(screen.queryByRole('status')).toBeNull();
    expect(localStorage.getItem('flow.roleTutorial.pending.u1')).toBeNull();
  });
});

describe('guide page', () => {
  it('lists only what the role may use, each button to its exact route', () => {
    auth.caps = ['archive'];
    render(
      <MemoryRouter>
        <GuidePage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /guide.entry.archive.action/ }).getAttribute('href')).toBe('/archive');
    expect(screen.queryByText('guide.entry.locations.title')).toBeNull();
    // His prompt: "the 'Replay welcome tour' button is useless; onboarding appears once" and "only the
    // replay-welcome-tour button is removed; the Guide itself stays".
    expect(screen.queryByRole('link', { name: /onboarding=replay|guide.replay/ })).toBeNull();
  });
});
