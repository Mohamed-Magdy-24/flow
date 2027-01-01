import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import './i18n';
import { Guard } from './AppGuard';

/**
 * His rule: a user must never see a feature he has no permission for. The sidebar and the Guide hide
 * what a role cannot use, but a hidden link is not a closed door - the address still has to refuse.
 * This is that half of the promise, and it is decided by the same capabilities everything else asks.
 */
const auth = vi.hoisted(() => ({ can: ((_action: string) => false) as (action: string) => boolean, profile: { id: 'u1' } as unknown }));

vi.mock('./shared/auth/AuthContext', () => ({
  ALL_SITES: '__all__',
  useAuth: () => ({ ...auth, can: (action: string) => auth.can(action) }),
}));

const show = (allowed: (a: { can: (action: string) => boolean }) => boolean) =>
  render(<MemoryRouter><Guard allowed={allowed}><p>the administration screen</p></Guard></MemoryRouter>);

describe('a screen closed to a role is closed by address too', () => {
  it('shows the refusal and not the screen when the capability is missing', () => {
    auth.can = () => false;
    show((a) => a.can('manageDocuments'));
    expect(screen.queryByText('the administration screen')).toBeNull();
    expect(screen.getByRole('link', { name: /back/i })).toBeTruthy();
  });

  it('opens the screen when the capability is held', () => {
    auth.can = (action: string) => action === 'manageDocuments';
    show((a) => a.can('manageDocuments'));
    expect(screen.getByText('the administration screen')).toBeTruthy();
  });

  it('renders nothing at all before a person is signed in', () => {
    auth.can = () => true;
    auth.profile = null as unknown;
    show(() => true);
    expect(screen.queryByText('the administration screen')).toBeNull();
    expect(screen.queryByRole('link', { name: /back/i })).toBeNull();
  });
});
