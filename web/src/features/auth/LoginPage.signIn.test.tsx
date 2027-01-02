import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { ApiError } from '../../shared/api/client';
import { LoginPage } from './LoginPage';

const auth = vi.hoisted(() => ({
  value: {
    profile: null as null | { id: string },
    loading: false,
    restoring: false,
    signIn: vi.fn(),
    verifyTwoFactor: vi.fn(),
    register: vi.fn(),
    signOut: vi.fn(),
    hasRole: () => false,
    can: () => false,
    activeSite: 'ALL',
    setActiveSite: vi.fn(),
    canSeeAllSites: false,
  },
}));

const apiMock = vi.hoisted(() => vi.fn());

vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('../../shared/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/client')>();
  return { ...actual, api: apiMock };
});

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<div>HOME PAGE</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

const registrationOptions = {
  departments: [{ id: 'dep1', siteId: 'site1', siteCode: 'FAC1', nameEn: 'Finance', nameAr: 'المالية' }],
  sites: [{ id: 'site1', code: 'FAC1', nameEn: 'Factory One', nameAr: 'المصنع الأول' }],
  roles: [{ code: 'standard_user', nameEn: 'Standard User', nameAr: 'مستخدم' }],
  takenSiteIds: [],
  takenDepartmentIds: [],
  administratorNeedsCode: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  auth.value.profile = null;
  auth.value.signIn.mockResolvedValue(null);
  auth.value.verifyTwoFactor.mockResolvedValue(undefined);
  auth.value.register.mockResolvedValue(undefined);
  apiMock.mockResolvedValue(registrationOptions);
});

describe('LoginPage (sign in)', () => {
  it('renders the sign-in form with email, password and a checked remember-me by default', () => {
    renderLogin();
    expect(screen.getByRole('heading', { name: 'Sign in to Flow' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('checkbox', { name: 'Remember me on this device' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('signs in with the trimmed email, the password and remember-me', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText('Email'), '  user@example.com  ');
    await user.type(screen.getByLabelText('Password'), 'secret-123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(auth.value.signIn).toHaveBeenCalledWith('user@example.com', 'secret-123', true));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('passes remember-me=false when the checkbox is unchecked', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.click(screen.getByRole('checkbox', { name: 'Remember me on this device' }));
    await user.type(screen.getByLabelText('Email'), 'user@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret-123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(auth.value.signIn).toHaveBeenCalledWith('user@example.com', 'secret-123', false));
  });

  it('shows the invalid-credentials message when sign-in is rejected', async () => {
    const user = userEvent.setup();
    auth.value.signIn.mockRejectedValue(new ApiError(401, 'invalid_credentials'));
    renderLogin();
    await user.type(screen.getByLabelText('Email'), 'user@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-pass');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
  });

  it('shows the locked message when the account is locked out', async () => {
    const user = userEvent.setup();
    auth.value.signIn.mockRejectedValue(new ApiError(423, 'locked'));
    renderLogin();
    await user.type(screen.getByLabelText('Email'), 'user@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret-123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts. Try again later.');
  });

  it('asks for the second-factor code when the password step returns a challenge', async () => {
    const user = userEvent.setup();
    auth.value.signIn.mockResolvedValue('challenge-token-1');
    renderLogin();
    await user.type(screen.getByLabelText('Email'), 'user@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret-123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Two-step verification' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Verification code'), '123456');
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }));
    await waitFor(() => expect(auth.value.verifyTwoFactor).toHaveBeenCalledWith('challenge-token-1', '123456', true));
  });

  it('shows the code message, not the password message, when the code is refused', async () => {
    const user = userEvent.setup();
    auth.value.signIn.mockResolvedValue('challenge-token-1');
    auth.value.verifyTwoFactor.mockRejectedValue(new ApiError(401, 'unauthorized'));
    renderLogin();
    await user.type(screen.getByLabelText('Email'), 'user@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret-123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.type(await screen.findByLabelText('Verification code'), '000000');
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/That code is not right/);
  });

  it('offers a forgotten password that says an administrator resets it, and sends nothing', async () => {
    const user = userEvent.setup();
    renderLogin();
    const summary = screen.getByText('Forgot your password?');
    await user.click(summary);
    // The honest answer: an administrator resets it from Users. No email, no fake reset flow.
    expect(await screen.findByText(/an administrator resets it for you/i)).toBeInTheDocument();
    expect(screen.getByText(/Nothing is sent by email/i)).toBeInTheDocument();
    // Nothing is sent: no reset request, no email, only the OIDC status the page asks on mount.
    const paths = apiMock.mock.calls.map((c) => String(c[0]));
    expect(paths.filter((x) => /password|reset|forgot|email/i.test(x))).toEqual([]);
  });

  it('shows no forgotten-password link while registering', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.click(screen.getByRole('button', { name: 'Set up this installation' }));
    expect(screen.queryByText('Forgot your password?')).not.toBeInTheDocument();
  });

  it('redirects home when a profile is already present', () => {
    auth.value.profile = { id: 'u1' };
    renderLogin();
    expect(screen.getByText('HOME PAGE')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument();
  });
});
