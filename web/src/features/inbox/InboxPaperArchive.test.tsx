import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { InboxDetail } from './InboxViews';

const queriesMock = vi.hoisted(() => ({ archiveFileNow: vi.fn() }));
let archiveAllowed = true;
vi.mock('../../shared/api/queries', () => ({
  queries: { archiveFileNow: queriesMock.archiveFileNow, dmAttachmentUrl: () => Promise.resolve('blob:file') },
}));
vi.mock('../../shared/auth/AuthContext', () => ({
  useAuth: () => ({ activeSite: 'ALL', can: (c: string) => (c === 'archive' ? archiveAllowed : true) }),
}));

const paperMessage = {
  id: 'm1', conversation_id: 'c1', sender_id: 'u2', sender_name: 'Dina Manager', body: '',
  created_at: '2027-01-01T09:00:00Z', document_id: 'doc-9', document_number: 'CDV-2027-000009',
};

const makeState = (items: unknown[]) => ({
  active: { id: 'c1', peer_name: 'Dina Manager', peer_id: 'u2', peer_roles: ['deptmanager'], document_id: null },
  profile: { id: 'me' }, draft: '', setDraft: vi.fn(), paperOpen: false, setPaperOpen: vi.fn(),
  messages: { isLoading: false, data: { items } },
  send: { mutate: vi.fn(), isPending: false }, attach: { mutate: vi.fn() }, sticker: { mutate: vi.fn() },
  bottomRef: { current: null }, fmtTime: () => '09:00',
}) as never;

const renderDetail = (items: unknown[]) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><InboxDetail state={makeState(items)} /></MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(async () => { vi.clearAllMocks(); archiveAllowed = true; await i18n.changeLanguage('en'); });

/**
 * His section 14: "A document received in chat he can ... send to archive". The paper is filed in the
 * archive itself, and the person is told plainly whether it was filed now or already there.
 */
describe('sending a paper from a chat to the archive', () => {
  it('files the paper and says so', async () => {
    queriesMock.archiveFileNow.mockResolvedValue({ itemId: 'a1', filed: true });
    renderDetail([paperMessage]);
    fireEvent.click(await screen.findByRole('button', { name: 'Send to the archive' }));
    await waitFor(() => expect(queriesMock.archiveFileNow).toHaveBeenCalledWith('doc-9'));
    expect(await screen.findByText('Filed in the archive.')).toBeInTheDocument();
    expect(screen.getByText('Open the archive')).toBeInTheDocument();
  });

  it('says the paper was already there instead of filing it twice', async () => {
    queriesMock.archiveFileNow.mockResolvedValue({ itemId: 'a1', filed: false });
    renderDetail([paperMessage]);
    fireEvent.click(await screen.findByRole('button', { name: 'Send to the archive' }));
    expect(await screen.findByText('This paper is already in the archive.')).toBeInTheDocument();
  });

  it('offers nothing to an account without the archive', async () => {
    archiveAllowed = false;
    renderDetail([paperMessage]);
    await screen.findByText('CDV-2027-000009');
    expect(screen.queryByRole('button', { name: 'Send to the archive' })).toBeNull();
  });
});
