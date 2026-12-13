import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import type { DocumentListItem, Paged } from '../../shared/api/types';
import { DocumentListPage } from './DocumentListPage';

const auth = vi.hoisted(() => ({
  value: {
    profile: null,
    loading: false,
    restoring: false,
    signIn: vi.fn(),
    register: vi.fn(),
    signOut: vi.fn(),
    hasRole: () => false,
    can: () => false,
    activeSite: 'ALL',
    setActiveSite: vi.fn(),
    canSeeAllSites: true,
  },
}));

const queriesMock = vi.hoisted(() => ({
  documents: vi.fn(),
  documentTypes: vi.fn(),
  savedFilters: vi.fn(),
  savedFilterCreate: vi.fn(),
  savedFilterRemove: vi.fn(),
}));

vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('../../shared/api/queries', () => ({ queries: queriesMock }));

const doc = (over: Partial<DocumentListItem> = {}): DocumentListItem => ({
  id: 'd1',
  number: 'PR-2026-001',
  typeCode: 'PR',
  summary: 'Office chairs for HQ',
  amount: '1500.00',
  currency: 'EGP',
  status: 'IN_REVIEW',
  currentStep: 2,
  stepRole: 'cfo',
  stepTotal: 3,
  stepSlaHours: 24,
  stepAssignedAt: '2026-12-01T09:00:00Z',
  deadlineDueAt: null,
  version: 1,
  updatedAt: '2026-12-05T10:30:00Z',
  siteCode: 'FAC1',
  creatorName: 'Mona Ali',
  ...over,
});

const paged = (items: DocumentListItem[]): Paged<DocumentListItem> => ({ items, total: items.length, page: 1, pageSize: 20 });

function renderPage(scope: 'mine' | 'visible' = 'mine') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DocumentListPage scope={scope} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  queriesMock.savedFilters.mockResolvedValue({ items: [] });
  // The filter offers the installation's own types, so the test supplies them the way the API does.
  queriesMock.documentTypes.mockResolvedValue({
    items: [
      { id: 't1', code: 'PR', nameEn: 'Purchase Request', nameAr: 'طلب شراء', formSchema: { amountRequired: true, fields: [] } },
      { id: 't2', code: 'CDV', nameEn: 'Cash Disbursement', nameAr: 'صرف نقدية', formSchema: { amountRequired: true, fields: [] } },
    ],
  });
});

describe('DocumentListPage', () => {
  it('shows the loading skeleton while the documents query is pending', () => {
    queriesMock.documents.mockReturnValue(new Promise(() => undefined));
    renderPage();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(queriesMock.documents).toHaveBeenCalledTimes(1);
    const [params, site] = queriesMock.documents.mock.calls[0]!;
    expect(params.get('scope')).toBe('mine');
    expect(site).toBe('ALL');
  });

  it('renders the documents returned by the query with their statuses', async () => {
    queriesMock.documents.mockResolvedValue(paged([doc(), doc({ id: 'd2', number: 'PCV-2026-003', typeCode: 'PCV', summary: 'Taxi receipts', status: 'PAID' })]));
    renderPage();
    expect(await screen.findByText('Office chairs for HQ')).toBeInTheDocument();
    expect(screen.getByText('Taxi receipts')).toBeInTheDocument();
    const table = within(screen.getByRole('table'));
    expect(table.getByText('In review')).toBeInTheDocument();
    expect(table.getByText('Paid')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'My Documents' })).toBeInTheDocument();
  });

  it('shows the empty state when the query returns no documents', async () => {
    queriesMock.documents.mockResolvedValue(paged([]));
    renderPage('visible');
    expect(await screen.findByText('No documents match these filters.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'All Documents' })).toBeInTheDocument();
  });

  it('shows an error state with a retry action when the query fails', async () => {
    queriesMock.documents.mockRejectedValue(new Error('boom'));
    renderPage();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('refetches with the status filter when the status select changes', async () => {
    const user = userEvent.setup();
    queriesMock.documents.mockResolvedValue(paged([doc()]));
    renderPage();
    await screen.findByText('Office chairs for HQ');

    await user.selectOptions(screen.getByLabelText('Status'), 'PAID');
    await waitFor(() => {
      const calls = queriesMock.documents.mock.calls;
      expect(calls[calls.length - 1]![0].get('status')).toBe('PAID');
    });
  });

  it('refetches with the type filter when the type select changes', async () => {
    const user = userEvent.setup();
    queriesMock.documents.mockResolvedValue(paged([doc()]));
    renderPage();
    await screen.findByText('Office chairs for HQ');

    await user.selectOptions(screen.getByLabelText('Type'), 'CDV');
    await waitFor(() => {
      const calls = queriesMock.documents.mock.calls;
      expect(calls[calls.length - 1]![0].get('type')).toBe('CDV');
    });
  });

  it('applies the search text to the query when the search field loses focus', async () => {
    const user = userEvent.setup();
    queriesMock.documents.mockResolvedValue(paged([doc()]));
    renderPage();
    await screen.findByText('Office chairs for HQ');

    const search = screen.getByLabelText('Search');
    await user.type(search, 'chairs');
    await user.tab();
    await waitFor(() => {
      const calls = queriesMock.documents.mock.calls;
      expect(calls[calls.length - 1]![0].get('q')).toBe('chairs');
    });
  });

  it('hides the export action without the reports.export capability', async () => {
    queriesMock.documents.mockResolvedValue(paged([doc()]));
    renderPage();
    await screen.findByText('Office chairs for HQ');
    expect(screen.queryByRole('button', { name: /Export/ })).not.toBeInTheDocument();
  });
});
