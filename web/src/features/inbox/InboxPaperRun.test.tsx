import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { InboxDetail } from './InboxViews';

const queriesMock = vi.hoisted(() => ({ dmRerunPaper: vi.fn() }));
vi.mock('../../shared/api/queries', () => ({
  queries: { dmRerunPaper: queriesMock.dmRerunPaper, dmAttachmentUrl: () => Promise.resolve('blob:file') },
}));
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => ({ activeSite: 'ALL', can: () => true }) }));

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

beforeEach(async () => { vi.clearAllMocks(); await i18n.changeLanguage('en'); });

/**
 * His decision on "run it through a cycle once": the chat raises a NEW paper of the same type on the same
 * cycle and sends it to walk. The card then says which paper it is and opens it, so the person can follow
 * it stage by stage.
 */
describe('running a paper received in a chat through its cycle', () => {
  it('asks the server for a new paper from the one in the chat', async () => {
    queriesMock.dmRerunPaper.mockResolvedValue({ id: 'doc-77', number: 'CDV-2027-000077' });
    renderDetail([paperMessage]);
    fireEvent.click(await screen.findByRole('button', { name: 'Run it through the cycle once' }));
    await waitFor(() => expect(queriesMock.dmRerunPaper).toHaveBeenCalledWith('c1', 'doc-9'));
    const link = await screen.findByText('Open it');
    expect(link.closest('a')?.getAttribute('href')).toBe('/documents/doc-77');
    expect(screen.getByText(/CDV-2027-000077/)).toBeInTheDocument();
  });

  it('says nothing about a new paper until the server has made one', async () => {
    renderDetail([paperMessage]);
    await screen.findByText('CDV-2027-000009');
    expect(screen.queryByText('Open it')).toBeNull();
  });

  it('shows no new paper when the server refuses', async () => {
    queriesMock.dmRerunPaper.mockRejectedValue(new Error('no access'));
    renderDetail([paperMessage]);
    fireEvent.click(await screen.findByRole('button', { name: 'Run it through the cycle once' }));
    await waitFor(() => expect(queriesMock.dmRerunPaper).toHaveBeenCalled());
    expect(screen.queryByText('Open it')).toBeNull();
  });
});
