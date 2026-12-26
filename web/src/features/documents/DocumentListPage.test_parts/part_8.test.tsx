import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../../i18n';
import type { DocumentListItem, Paged } from '../../../shared/api/types';
import { DocumentListPage } from '../DocumentListPage';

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
  savedFilterUpdate: vi.fn(),
  savedFilterShare: vi.fn(),
  savedFilterUnshare: vi.fn(),
  savedFilterRemove: vi.fn(),
}));

vi.mock('../../../shared/auth/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('../../../shared/api/queries', () => ({ queries: queriesMock }));
vi.mock('../../../shared/api/client', () => ({
  api: vi.fn(async () => ({ items: [{ id: 'u2', fullName: 'Omar Employee' }] })),
}));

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
  it('applies a shared saved filter and offers no editing for it', async () => {
    const user = userEvent.setup();
    queriesMock.documents.mockResolvedValue(paged([doc()]));
    queriesMock.savedFilters.mockResolvedValue({
      items: [
        {
          id: 'f1', name: 'Big papers', params: { amountMin: '5000' }, createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z', mine: false, ownerId: 'u9', ownerName: 'Mona Ali', shares: [],
        },
      ],
    });
    renderPage();
    await screen.findByText('Office chairs for HQ');

    await user.selectOptions(screen.getByLabelText('Saved filters'), 'f1');
    await waitFor(() => {
      const calls = queriesMock.documents.mock.calls;
      expect(calls[calls.length - 1]![0].get('amountMin')).toBe('5000');
    });
    expect(screen.queryByRole('button', { name: 'Rename' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument();
  });
});
