import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { LoginPage } from './LoginPage';

const auth = vi.hoisted(() => ({
  value: {
    profile: null as null | { id: string },
    signIn: vi.fn(),
    verifyTwoFactor: vi.fn(),
    register: vi.fn(),
  },
}));
const apiMock = vi.hoisted(() => vi.fn());

vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('../../shared/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/client')>();
  return { ...actual, api: apiMock };
});

function renderLogin(entry = '/login') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const originalLocation = window.location;
beforeEach(() => {
  Object.defineProperty(window, 'location', { value: originalLocation, writable: true });
  vi.clearAllMocks();
  window.history.replaceState(null, '', '/login');
  auth.value.signIn.mockResolvedValue(null);
  auth.value.verifyTwoFactor.mockResolvedValue(undefined);
});

describe('LoginPage single sign-on (#58)', () => {
  it('shows no SSO button while the operator has not enabled a provider', async () => {
    apiMock.mockResolvedValue({ enabled: false, label: null });
    renderLogin();
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/auth/oidc/status', { anonymous: true }));
    expect(screen.queryByRole('button', { name: /single sign-on/i })).not.toBeInTheDocument();
  });

  it('shows the operator label and starts the provider sign-in', async () => {
    apiMock.mockImplementation(async (path: string) => (
      path === '/auth/oidc/status'
        ? { enabled: true, label: 'Company sign-in' }
        : { authorizationUrl: 'https://login.example.com/authorize?state=x', expiresIn: 600 }
    ));
    const assign = vi.fn();
    Object.defineProperty(window, 'location', {
      value: { ...window.location, assign, hash: '', search: '', pathname: '/login' },
      writable: true,
    });
    renderLogin();
    const button = await screen.findByRole('button', { name: 'Company sign-in' });
    await userEvent.setup().click(button);
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/auth/oidc/start', {
      method: 'POST', anonymous: true, withCookies: true,
      body: { client: 'web', rememberMe: true },
    }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(
      'https://login.example.com/authorize?state=x',
    ));
  });

  it('lands a two-step challenge from the fragment and scrubs it', async () => {
    apiMock.mockResolvedValue({ enabled: true, label: null });
    window.history.replaceState(null, '', '/login#oidcChallenge=challenge-1');
    renderLogin('/login#oidcChallenge=challenge-1');
    expect(await screen.findByRole('heading', { name: 'Two-step verification' }))
      .toBeInTheDocument();
    expect(window.location.hash).toBe('');
  });

  it('explains a failed SSO landing', async () => {
    apiMock.mockResolvedValue({ enabled: true, label: null });
    window.history.replaceState(null, '', '/login?oidc=error');
    renderLogin('/login?oidc=error');
    expect(await screen.findByText(/Single sign-on did not finish/)).toBeInTheDocument();
  });
});
