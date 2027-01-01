import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { InboxDetail } from './InboxViews';

/**
 * His section 14: "make voice recordings". The composer records from the microphone and sends the
 * recording into the chat as a file; the thread plays it back. A browser without a recorder is not
 * offered one.
 */
vi.mock('../../shared/api/queries', () => ({ queries: { dmAttachmentUrl: () => Promise.resolve('blob:voice') } }));
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => ({ activeSite: 'ALL', can: () => true }) }));

class FakeRecorder {
  static last: FakeRecorder | null = null;
  state = 'inactive';
  mimeType = 'audio/webm';
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(public stream: unknown) { FakeRecorder.last = this; }
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['sound'], { type: 'audio/webm' }) });
    this.onstop?.();
  }
}

const makeState = (items: unknown[] = []) => ({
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
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] }) },
    configurable: true,
  });
  (globalThis as unknown as { MediaRecorder: unknown }).MediaRecorder = FakeRecorder;
});

describe('a voice message', () => {
  it('records and sends the recording into the chat', async () => {
    const state = makeState();
    renderDetail(state);
    fireEvent.click(screen.getByRole('button', { name: 'Record a voice message' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Stop and send the recording' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Stop and send the recording' }));
    await waitFor(() => expect((state as unknown as { attach: { mutate: ReturnType<typeof vi.fn> } }).attach.mutate).toHaveBeenCalled());
    const sent = (state as unknown as { attach: { mutate: ReturnType<typeof vi.fn> } }).attach.mutate.mock.calls[0]![0] as { id: string; file: File };
    expect(sent.id).toBe('c1');
    expect(sent.file.type).toBe('audio/webm');
  });

  it('plays a voice message back in the thread', async () => {
    renderDetail(makeState([{
      id: 'm1', conversation_id: 'c1', sender_id: 'u2', sender_name: 'Dina Manager', body: '',
      created_at: '2027-01-01T09:00:00Z', attachment_id: 'a1', attachment_name: 'voice.webm', attachment_mime: 'audio/webm',
    }]));
    const player = await screen.findByLabelText('voice.webm');
    expect(player.tagName.toLowerCase()).toBe('audio');
  });

  it('offers no recorder where the browser has none', () => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
    renderDetail(makeState());
    expect(screen.queryByRole('button', { name: 'Record a voice message' })).toBeNull();
  });
});
