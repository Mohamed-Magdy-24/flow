import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { Landing } from './Landing';

/**
 * His 5.1 and 5.2: the administrator's landing must not say "Your account has no permissions yet"
 * and leave him there. On a fresh installation there is no location, and he is the one who creates
 * it, so he gets the setup card with the button that starts it. Everybody else without a location
 * still gets the honest explanation of how access is granted.
 */
const auth = vi.hoisted(() => ({
  profile: { id: 'u1', publicId: 'FL-1', sites: [] as { id: string }[] } as unknown,
  held: new Set<string>(),
}));

vi.mock('../../shared/auth/AuthContext', () => ({
  ALL_SITES: '__all__',
  useAuth: () => ({ profile: auth.profile, can: (action: string) => auth.held.has(action) }),
}));
vi.mock('./HomePage', () => ({ HomePage: () => <p>the desk</p> }));

const show = () => render(<MemoryRouter><Landing /></MemoryRouter>);

describe('the landing an account with no location sees', () => {
  it('walks an administrator through setup instead of telling him he has no permissions', () => {
    auth.profile = { id: 'u1', publicId: 'FL-1', sites: [] };
    auth.held = new Set(['manageSites']);
    show();
    expect(screen.getByText(/set up flow/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /create your first location/i })).toBeTruthy();
    expect(screen.queryByText(/no permissions yet/i)).toBeNull();
  });

  it('keeps the explanation for an account that cannot set anything up', () => {
    auth.profile = { id: 'u2', publicId: 'FL-2', sites: [] };
    auth.held = new Set(['documents.create']);
    show();
    expect(screen.getByText(/no permissions yet/i)).toBeTruthy();
    expect(screen.queryByText(/set up flow/i)).toBeNull();
  });

  it('sends an account that already has a location to its desk', () => {
    auth.profile = { id: 'u3', publicId: 'FL-3', sites: [{ id: 's1' }] };
    auth.held = new Set();
    show();
    expect(screen.getByText('the desk')).toBeTruthy();
  });
});
