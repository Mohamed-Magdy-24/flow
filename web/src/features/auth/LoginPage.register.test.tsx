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

beforeEach(() => {
  vi.clearAllMocks();
  auth.value.profile = null;
  auth.value.signIn.mockResolvedValue(null);
  auth.value.register.mockResolvedValue(undefined);
  apiMock.mockResolvedValue({ administratorAvailable: true });
});

/**
 * The public form is the administrator's door and nothing else: no role, no department, no position,
 * only the person, their company address, a password and the one-time setup code.
 */
describe('LoginPage (the administrator door)', () => {
  async function openRegister(user: ReturnType<typeof userEvent.setup>) {
    renderLogin();
    await user.click(screen.getByRole('button', { name: 'Set up this installation' }));
    expect(await screen.findByRole('heading', { name: 'Create the administrator account' })).toBeInTheDocument();
  }

  it('asks for a name, an address, a password and the setup code, and offers no role, department or position', async () => {
    const user = userEvent.setup();
    await openRegister(user);
    expect(screen.getByLabelText('Full name')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByLabelText('Confirm password')).toBeInTheDocument();
    expect(screen.getByLabelText('Setup code')).toBeInTheDocument();
    for (const gone of ['Role', 'Department', 'Factory', 'Position', 'Job title']) {
      expect(screen.queryByLabelText(gone)).toBeNull();
    }
  });

  it('refuses to submit without the setup code, without calling the server', async () => {
    const user = userEvent.setup();
    await openRegister(user);
    await user.type(screen.getByLabelText('Full name'), 'Mona Adel');
    await user.type(screen.getByLabelText('Email'), 'mona@flow');
    await user.type(screen.getByLabelText('Password'), 'Passw0rd!xyz');
    await user.type(screen.getByLabelText('Confirm password'), 'Passw0rd!xyz');
    await user.click(screen.getByRole('button', { name: 'Create the administrator' }));
    expect(await screen.findByText('Enter the setup code.')).toBeInTheDocument();
    expect(auth.value.register).not.toHaveBeenCalled();
  });

  it('sends the name, the company address, the password, the language and the code, and nothing else', async () => {
    const user = userEvent.setup();
    await openRegister(user);
    await user.type(screen.getByLabelText('Full name'), 'Mona Adel');
    await user.type(screen.getByLabelText('Email'), 'mona@flow');
    await user.type(screen.getByLabelText('Password'), 'Passw0rd!xyz');
    await user.type(screen.getByLabelText('Confirm password'), 'Passw0rd!xyz');
    await user.type(screen.getByLabelText('Setup code'), 'ABCDEFGHJK');
    await user.click(screen.getByRole('button', { name: 'Create the administrator' }));
    await waitFor(() => expect(auth.value.register).toHaveBeenCalledWith('Mona Adel', 'mona@flow', 'Passw0rd!xyz', 'en', 'ABCDEFGHJK'));
  });

  it('names a wrong setup code, and says the door is closed once the administrator exists', async () => {
    const user = userEvent.setup();
    await openRegister(user);
    auth.value.register.mockRejectedValueOnce(new ApiError(403, 'forbidden', { activationCode: 'setup_code_wrong' }));
    await user.type(screen.getByLabelText('Full name'), 'Mona Adel');
    await user.type(screen.getByLabelText('Email'), 'mona@flow');
    await user.type(screen.getByLabelText('Password'), 'Passw0rd!xyz');
    await user.type(screen.getByLabelText('Confirm password'), 'Passw0rd!xyz');
    await user.type(screen.getByLabelText('Setup code'), 'WRONGCODE1');
    await user.click(screen.getByRole('button', { name: 'Create the administrator' }));
    expect(await screen.findByText('The setup code is missing or wrong.')).toBeInTheDocument();

    auth.value.register.mockRejectedValueOnce(new ApiError(403, 'forbidden', { activationCode: 'administrator_taken' }));
    await user.click(screen.getByRole('button', { name: 'Create the administrator' }));
    expect(await screen.findByText(/The administrator account already exists/)).toBeInTheDocument();
  });

  it('says the administrator exists instead of offering the form when there is nobody left to create', async () => {
    const user = userEvent.setup();
    apiMock.mockResolvedValue({ administratorAvailable: false });
    renderLogin();
    await user.click(screen.getByRole('button', { name: 'Set up this installation' }));
    expect(await screen.findByText(/Ask the administrator to create an account for you/)).toBeInTheDocument();
    expect(screen.getByLabelText('Setup code')).toBeDisabled();
  });
});
