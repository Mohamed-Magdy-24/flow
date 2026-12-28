import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DocumentStatus } from '../../shared/api/types';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApprovalsPage } from './ApprovalsPage';
const auth = vi.hoisted(() => ({
  value: {
    activeSite: 'site-1',
    profile: { catalog: { stageRoles: ['manager'] }, sites: [{ id: 'site-1', code: 'F1', nameEn: 'Factory', nameAr: 'مصنع', isDefault: true }] },
    can: (capability: string) => capability === 'approvals.bulkApprove',
    hasRole: () => false,
  },
}));
vi.mock('../../shared/auth/AuthContext', () => ({
  useAuth: () => auth.value,
  ALL_SITES: 'all',
}));

const apiMock = vi.hoisted(() => vi.fn());
const fetchBlobUrlMock = vi.hoisted(() => vi.fn());
vi.mock('../../shared/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/client')>();
  return { ...actual, api: apiMock, fetchBlobUrl: fetchBlobUrlMock };
});

const extractMock = vi.hoisted(() => vi.fn());
vi.mock('../documents/signatureImage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../documents/signatureImage')>();
  return { ...actual, extractSignatureFromFile: extractMock };
});

const EXTRACTED = 'data:image/png;base64,EXTRACTED-SIGNATURE-ONLY';

const doc = {
  id: 'doc-1',
  number: 'CDV-F1-2026-00007',
  typeCode: 'CDV',
  typeNameEn: 'Cash disbursement',
  typeNameAr: 'صرف نقدية',
  summary: 'Spare parts',
  amount: '1500.00',
  currency: 'EGP',
  status: DocumentStatus.InReview,
  currentStep: 1,
  stepRole: 'manager',
  stepTotal: 2,
  stepSlaHours: null,
  stepAssignedAt: null,
  deadlineDueAt: null,
  version: 3,
  updatedAt: '2026-12-13T10:00:00.000Z',
  siteCode: 'F1',
  creatorName: 'Hana Employee',
  creatorUserId: 'user-1',
  creatorHasAvatar: false,
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/approvals?view=list']}>
        <ApprovalsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  // The pad's draw canvas has no rasteriser in jsdom; a null context is all it needs here.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  apiMock.mockImplementation(async (path: string) => {
    if (path.startsWith('/inbox')) return { items: [doc], total: 1, page: 1, pageSize: 25 };
    if (path === '/document-types') return { items: [] };
    if (path === '/documents/bulk-approve') return { results: [{ ok: true }] };
    return {};
  });
  extractMock.mockResolvedValue({ mime: 'image/png', data: EXTRACTED, width: 900, height: 240, bytes: 40_000 });
});

describe('bulk approval and the active signature', () => {
  it('prompts to add a signature before bulk approving when none is active, then proceeds', async () => {
    fetchBlobUrlMock.mockResolvedValue(null); // no active signature on file
    renderPage();
    await userEvent.click(await screen.findByLabelText('Select document'));
    await userEvent.click(screen.getByRole('button', { name: 'Approve selected' }));

    // The signature prompt comes first; the bulk confirmation does not.
    expect(await screen.findByText('Add your signature first')).toBeInTheDocument();
    expect(screen.queryByText(/Approve 1 document\?/)).toBeNull();
    expect(apiMock).not.toHaveBeenCalledWith('/documents/bulk-approve', expect.anything());

    fireEvent.click(screen.getByRole('button', { name: 'Upload a picture' }));
    const file = new File(['the whole photograph'], 'paper.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Upload a picture'), { target: { files: [file] } });
    expect(await screen.findByRole('img', { name: 'Your signature' })).toHaveAttribute('src', EXTRACTED);

    await userEvent.click(screen.getByRole('button', { name: 'Add signature' }));
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/me/signatures', {
        method: 'POST',
        body: { mime: 'image/png', data: EXTRACTED, activate: true },
      }),
    );

    // Saving the signature leads into the bulk confirmation, which then approves.
    expect(await screen.findByText(/Approve 1 document\?/)).toBeInTheDocument();
    const approveButtons = screen.getAllByRole('button', { name: 'Approve selected' });
    await userEvent.click(approveButtons[approveButtons.length - 1]!);
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/documents/bulk-approve', {
        method: 'POST',
        body: { items: [{ id: 'doc-1', version: 3 }] },
      }),
    );
  });

  it('goes straight to confirmation when an active signature is on file', async () => {
    fetchBlobUrlMock.mockResolvedValue('blob:active-signature');
    renderPage();
    await userEvent.click(await screen.findByLabelText('Select document'));
    await userEvent.click(screen.getByRole('button', { name: 'Approve selected' }));
    expect(await screen.findByText(/Approve 1 document\?/)).toBeInTheDocument();
    expect(screen.queryByText('Add your signature first')).toBeNull();
    expect(fetchBlobUrlMock).toHaveBeenCalledWith('/me/signature');
  });
});
