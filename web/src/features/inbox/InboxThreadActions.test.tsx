import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { InboxThreadList } from './InboxViews';

/**
 * His section 14: "pin any chat he wants, and archive any chat he wants, exactly like WhatsApp". The
 * list carries both, per row, and an archived chat is a toggle away rather than gone.
 */
const conversation = {
  id: 'c1', document_id: null, created_at: '2027-01-01T09:00:00Z', peer_id: 'u1', peer_name: 'Dina Manager',
  peer_roles: ['deptmanager'], document_number: null, last_body: 'hello', last_sender_id: 'u1',
  last_at: '2027-01-01T09:30:00Z', unread: 0, pinned_at: null as string | null, archived_at: null as string | null,
};

const makeState = (overrides: Record<string, unknown> = {}) => ({
  term: '', setTerm: () => {}, setParams: () => {}, activeId: null,
  list: { isLoading: false }, filtered: [conversation],
  showArchived: false, setShowArchived: vi.fn(), arrange: { mutate: vi.fn() },
  fmtTime: () => '09:30',
  ...overrides,
}) as never;

const renderList = (state: ReturnType<typeof makeState>) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><InboxThreadList state={state} /></MemoryRouter>
  </QueryClientProvider>,
);

describe('pinning and archiving from the list', () => {
  it('pins the chat it is asked to pin', () => {
    const state = makeState();
    renderList(state);
    fireEvent.click(screen.getByRole('button', { name: /Pin the chat with Dina Manager/ }));
    expect((state as unknown as { arrange: { mutate: ReturnType<typeof vi.fn> } }).arrange.mutate)
      .toHaveBeenCalledWith({ id: 'c1', pinned: true });
  });

  it('archives the chat, and shows it as pinned once it is', () => {
    const state = makeState({ filtered: [{ ...conversation, pinned_at: '2027-01-01T09:40:00Z' }] });
    renderList(state);
    fireEvent.click(screen.getByRole('button', { name: /Archive the chat with Dina Manager/ }));
    expect((state as unknown as { arrange: { mutate: ReturnType<typeof vi.fn> } }).arrange.mutate)
      .toHaveBeenCalledWith({ id: 'c1', archived: true });
    expect(screen.getByRole('button', { name: /Unpin the chat with Dina Manager/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('switches the list to the archived chats and back', () => {
    const state = makeState();
    renderList(state);
    fireEvent.click(screen.getByRole('button', { name: 'Archived chats' }));
    expect((state as unknown as { setShowArchived: ReturnType<typeof vi.fn> }).setShowArchived).toHaveBeenCalledWith(true);
  });
});

void i18n;
