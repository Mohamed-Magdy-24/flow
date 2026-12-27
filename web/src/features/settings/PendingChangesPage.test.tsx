import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { PendingChangesPage } from './PendingChangesPage';
import { PrivilegeChangeStatuses } from './pendingChangeDto';

const apiMock = vi.hoisted(() => vi.fn());
vi.mock('../../shared/api/client', () => ({ api: apiMock }));
vi.mock('../../shared/auth/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'checker1' }, can: () => true }),
}));

const row = {
  id: 'pc1', kind: 'account-access', operation: 'update', status: PrivilegeChangeStatuses.Pending,
  makerId: 'maker1', makerName: 'Maker One', checkerId: null, checkerName: null,
  classification: 'expansion', selfBenefit: false, lockoutRisk: false,
  reasons: ['roleCodes gains cfo'],
  diff: [{ path: 'roleCodes', before: ['standard_user'], after: ['standard_user', 'cfo'], direction: 'expansion', reason: 'gains a role' }],
  decisionNote: null, createdAt: '2026-12-27T10:00:00Z',
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><PendingChangesPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  apiMock.mockImplementation(async (path: string) =>
    path.startsWith('/privilege-changes?') || path === '/privilege-changes'
      ? { items: [row], pending: 1 }
      : { ...row, status: PrivilegeChangeStatuses.Approved, checkerName: 'Checker' });
});

describe('PendingChangesPage', () => {
  it('shows the queue with the diff and who proposed it', async () => {
    renderPage();
    expect(await screen.findByText('Account access')).toBeInTheDocument();
    expect(screen.getByText(/Maker One/)).toBeInTheDocument();
    expect(screen.getByText('roleCodes')).toBeInTheDocument();
    expect(screen.getByText(/standard_user, cfo/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /To check \(1\)/ })).toBeInTheDocument();
  });

  it('approves with a reason through the decision prompt', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Approve and apply' }));
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Reason (optional)'), 'Checked against the request');
    await userEvent.click(dialog.getByRole('button', { name: 'Approve and apply' }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith(
      '/privilege-changes/pc1/approve',
      { method: 'POST', body: { note: 'Checked against the request' } },
    ));
  });
});
