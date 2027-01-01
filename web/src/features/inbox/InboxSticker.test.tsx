import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { InboxDetail } from './InboxViews';

const dmStickerCreate = vi.fn((_file: File) => Promise.resolve({ id: 's2' }));
vi.mock('../../shared/api/queries', () => ({
  queries: {
    dmAttachmentUrl: () => Promise.resolve('blob:file'),
    dmStickerUrl: () => Promise.resolve('blob:sticker'),
    dmStickers: () => Promise.resolve({ items: [{ id: 's1', label: '', file_name: 'smile.png', mime_type: 'image/png', byte_size: 10, created_at: '2027-01-01T09:00:00Z' }] }),
    dmStickerCreate: (file: File) => dmStickerCreate(file),
    dmStickerRemove: () => Promise.resolve(),
  },
}));
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => ({ activeSite: 'ALL', can: () => true }) }));

const makeState = (items: unknown[] = []) => ({
  active: { id: 'c1', peer_name: 'Dina Manager', peer_id: 'u2', peer_roles: ['deptmanager'], document_id: null },
  profile: { id: 'me' }, draft: '', setDraft: vi.fn(), paperOpen: false, setPaperOpen: vi.fn(),
  messages: { isLoading: false, data: { items } },
  send: { mutate: vi.fn(), isPending: false }, attach: { mutate: vi.fn() }, sticker: { mutate: vi.fn() },
  bottomRef: { current: null }, fmtTime: () => '09:00',
}) as never;

const renderDetail = (state: ReturnType<typeof makeState>) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><InboxDetail state={state} /></MemoryRouter>
  </QueryClientProvider>,
);

const spy = (state: ReturnType<typeof makeState>) =>
  (state as unknown as { sticker: { mutate: ReturnType<typeof vi.fn> } }).sticker.mutate;

beforeEach(async () => { await i18n.changeLanguage('en'); dmStickerCreate.mockClear(); });

/**
 * His section 14: "He can ... send ... stickers, create stickers". The set opens from the composer, a
 * sticker goes into the chat, and it is drawn as a sticker rather than as a photo.
 */
describe('stickers in a chat', () => {
  it('sends a sticker from the person\'s own set into the chat', async () => {
    const state = makeState();
    renderDetail(state);
    fireEvent.click(screen.getByRole('button', { name: 'Send a sticker' }));
    const sticker = await screen.findByRole('button', { name: 'smile.png' });
    fireEvent.click(sticker);
    expect(spy(state)).toHaveBeenCalledWith({ id: 'c1', stickerId: 's1' });
    expect(screen.queryByRole('dialog', { name: 'Stickers' })).toBeNull();
  });

  it('draws a sticker message as a sticker', async () => {
    renderDetail(makeState([{
      id: 'm1', conversation_id: 'c1', sender_id: 'u2', sender_name: 'Dina Manager', body: '',
      created_at: '2027-01-01T09:00:00Z', sticker_id: 's1', sticker_label: 'smile.png',
    }]));
    const image = await screen.findByAltText('smile.png');
    expect(image.className).toBe('inbox__sticker');
    expect(image.closest('.inbox__bubble--sticker')).toBeTruthy();
  });

  it('creates a sticker from a picture on the device', async () => {
    renderDetail(makeState());
    fireEvent.click(screen.getByRole('button', { name: 'Send a sticker' }));
    const input = await screen.findByLabelText('New sticker from a picture');
    const file = new File(['picture'], 'cat.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(dmStickerCreate).toHaveBeenCalled());
    expect((dmStickerCreate.mock.calls[0] as unknown as File[])[0]).toBeInstanceOf(File);
  });
});
