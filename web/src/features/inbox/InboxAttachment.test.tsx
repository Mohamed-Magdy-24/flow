import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { InboxDetail } from './InboxViews';

/**
 * His section 14: "He can send a photo, a document ... in a chat". The composer carries a file, and the
 * thread shows a photo as a photo and a document as a file with its size.
 */
const api = vi.hoisted(() => ({ dmAttachmentUrl: vi.fn() }));
vi.mock('../../shared/api/queries', () => ({ queries: { dmAttachmentUrl: (id: string) => api.dmAttachmentUrl(id) } }));
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => ({ activeSite: 'ALL', can: () => true }) }));

const base = {
  conversation_id: 'c1', sender_id: 'u2', sender_name: 'Dina Manager', body: '', created_at: '2027-01-01T09:00:00Z',
};

const makeState = (items: unknown[]) => ({
  active: { id: 'c1', peer_name: 'Dina Manager', peer_id: 'u2', peer_roles: ['deptmanager'], document_id: null },
  profile: { id: 'me' }, draft: '', setDraft: vi.fn(), paperOpen: false, setPaperOpen: vi.fn(),
  messages: { isLoading: false, data: { items } },
  send: { mutate: vi.fn(), isPending: false }, attach: { mutate: vi.fn() }, bottomRef: { current: null },
  fmtTime: () => '09:00',
}) as never;

const renderDetail = (state: ReturnType<typeof makeState>) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><InboxDetail state={state} /></MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(async () => {
  await i18n.changeLanguage('en');
  api.dmAttachmentUrl.mockResolvedValue('blob:photo');
});

describe('a photo or a document in a chat', () => {
  it('shows a photo as a photo', async () => {
    renderDetail(makeState([{ ...base, id: 'm1', attachment_id: 'a1', attachment_name: 'photo.png', attachment_mime: 'image/png' }]));
    const image = await screen.findByRole('img', { name: 'photo.png' });
    expect(image.getAttribute('src')).toBe('blob:photo');
  });

  it('shows a document as a file with its size', async () => {
    renderDetail(makeState([{ ...base, id: 'm2', attachment_id: 'a2', attachment_name: 'invoice.pdf', attachment_mime: 'application/pdf', attachment_size: 2048 }]));
    await waitFor(() => expect(screen.getByRole('link', { name: /invoice\.pdf/ })).toBeTruthy());
    expect(screen.getByText(/2 KB/)).toBeTruthy();
  });

  it('sends the chosen file into the conversation', async () => {
    const state = makeState([]);
    renderDetail(state);
    const file = new File(['hello'], 'note.txt', { type: 'text/plain' });
    const input = screen.getByLabelText('Attach a photo or a document', { selector: 'input' }) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });
    expect((state as unknown as { attach: { mutate: ReturnType<typeof vi.fn> } }).attach.mutate)
      .toHaveBeenCalledWith({ id: 'c1', file });
  });
});
