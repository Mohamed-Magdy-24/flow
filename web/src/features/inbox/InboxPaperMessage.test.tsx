import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { InboxDetail } from './InboxViews';

/**
 * His section 14: "Sending a paper to someone ... or he types the ID directly". The composer names a
 * paper through a search, the message carries it, and the thread shows the paper as a paper.
 */
const search = vi.hoisted(() => ({ globalSearch: vi.fn() }));
vi.mock('../../shared/api/queries', () => ({ queries: { globalSearch: (q: string, site: string) => search.globalSearch(q, site) } }));
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => ({ activeSite: 'ALL', can: () => true }) }));

const message = {
  id: 'm1', conversation_id: 'c1', sender_id: 'u2', sender_name: 'Dina Manager', body: '',
  created_at: '2027-01-01T09:00:00Z', document_id: 'doc-1', document_number: 'CDV-BNF-2026-00001',
  document_summary: 'Paper in a message',
};

const makeState = (overrides: Record<string, unknown> = {}) => ({
  active: { id: 'c1', peer_name: 'Dina Manager', peer_id: 'u2', peer_roles: ['deptmanager'], document_id: null },
  profile: { id: 'me' }, draft: '', setDraft: vi.fn(), paperOpen: false, setPaperOpen: vi.fn(),
  messages: { isLoading: false, data: { items: [message] } },
  send: { mutate: vi.fn(), isPending: false }, bottomRef: { current: null },
  fmtTime: () => '09:00', setShowArchived: vi.fn(), showArchived: false,
  ...overrides,
}) as never;

const renderDetail = (state: ReturnType<typeof makeState>) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><InboxDetail state={state} /></MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(async () => {
  await i18n.changeLanguage('en');
  search.globalSearch.mockResolvedValue({ items: [{
    id: 'doc-1', number: 'CDV-BNF-2026-00001', summary: 'Paper in a message', typeNameEn: 'Cash disbursement',
    typeNameAr: 'صرف نقدي', siteCode: 'BNF', matchedOn: ['summary'],
  }] });
});

describe('a paper in a chat', () => {
  it('shows the paper in the thread as a paper, with a link to it', () => {
    renderDetail(makeState());
    const link = screen.getByRole('link', { name: /CDV-BNF-2026-00001/ });
    expect(link.getAttribute('href')).toBe('/documents/doc-1');
  });

  it('opens the paper search from the composer and sends the chosen paper', async () => {
    const state = makeState({ paperOpen: true });
    renderDetail(state);
    fireEvent.change(screen.getByLabelText('Number or summary of the paper'), { target: { value: 'Paper' } });
    await waitFor(() => expect(screen.getByRole('button', { name: /Paper in a message/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Paper in a message/ }));
    expect((state as unknown as { send: { mutate: ReturnType<typeof vi.fn> } }).send.mutate)
      .toHaveBeenCalledWith({ id: 'c1', body: '', documentId: 'doc-1' });
  });

  it('offers the paper button in the composer', () => {
    renderDetail(makeState());
    expect(screen.getByRole('button', { name: 'Send a paper' })).toBeTruthy();
  });
});
