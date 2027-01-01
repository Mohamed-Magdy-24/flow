import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { InboxDetail } from './InboxViews';

const queriesMock = vi.hoisted(() => ({ postMessage: vi.fn(() => Promise.resolve({})) }));
let chatAllowed = true;
vi.mock('../../shared/api/queries', () => ({
  queries: { postMessage: queriesMock.postMessage, dmAttachmentUrl: () => Promise.resolve('blob:file') },
}));
vi.mock('../../shared/auth/AuthContext', () => ({
  useAuth: () => ({ activeSite: 'ALL', can: (c: string) => (c === 'communication.chat' ? chatAllowed : true) }),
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

beforeEach(async () => { vi.clearAllMocks(); chatAllowed = true; await i18n.changeLanguage('en'); });

/**
 * His section 14: "A document received in chat he can remark on". The remark lands on the paper's own
 * discussion, through the paper's message endpoint, so only people who may open the paper read it.
 */
describe('a remark on a paper received in a chat', () => {
  it('writes the remark on the paper', async () => {
    renderDetail([paperMessage]);
    fireEvent.click(await screen.findByRole('button', { name: 'Remark on the paper' }));
    fireEvent.change(screen.getByLabelText('What do you want to say about this paper?'), { target: { value: 'The invoice is missing.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add the remark' }));
    await waitFor(() => expect(queriesMock.postMessage).toHaveBeenCalledWith('doc-9', 'The invoice is missing.', []));
    await waitFor(() => expect(screen.queryByLabelText('What do you want to say about this paper?')).toBeNull());
  });

  it('offers no remark where the account may not discuss papers', async () => {
    chatAllowed = false;
    renderDetail([paperMessage]);
    await screen.findByText('CDV-2027-000009');
    expect(screen.queryByRole('button', { name: 'Remark on the paper' })).toBeNull();
  });

  it('sends nothing for an empty remark', async () => {
    renderDetail([paperMessage]);
    fireEvent.click(await screen.findByRole('button', { name: 'Remark on the paper' }));
    const add = screen.getByRole('button', { name: 'Add the remark' });
    expect((add as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(add);
    expect(queriesMock.postMessage).not.toHaveBeenCalled();
  });
});
