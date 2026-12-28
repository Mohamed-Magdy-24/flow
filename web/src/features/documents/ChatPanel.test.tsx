import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { ToastProvider } from '../../design-system/components';
import { ChatPanel } from './ChatPanel';

const api = vi.hoisted(() => ({
  messages: vi.fn(),
  directory: vi.fn(),
  postMessage: vi.fn(),
}));
vi.mock('../../shared/api/queries', () => ({ queries: api }));
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'me1' } }) }));

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <ChatPanel documentId="doc1" />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
  api.messages.mockResolvedValue({ items: [] });
  api.directory.mockResolvedValue({
    items: [
      { id: 'me1', fullName: 'Me Myself' },
      { id: 'u3', fullName: 'Omar Adel' },
    ],
  });
  api.postMessage.mockResolvedValue({});
});

describe('ChatPanel mentions', () => {
  it('a pick writes @name into the message and names them on send, as mobile does', async () => {
    renderPanel();
    const draft = await screen.findByLabelText('Write a message');
    await userEvent.type(draft, 'please check');
    await userEvent.type(screen.getByRole('combobox', { name: 'Mention someone' }), '@omar');
    await userEvent.click(screen.getByRole('option', { name: /Omar Adel/ }));
    expect(draft).toHaveValue('please check @Omar Adel ');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(api.postMessage).toHaveBeenCalledWith('doc1', 'please check @Omar Adel', ['u3']);
  });

  it('removing the chip takes the @name back out of the message', async () => {
    renderPanel();
    const draft = await screen.findByLabelText('Write a message');
    await userEvent.type(screen.getByRole('combobox', { name: 'Mention someone' }), '@omar');
    await userEvent.click(screen.getByRole('option', { name: /Omar Adel/ }));
    expect(draft).toHaveValue('@Omar Adel ');
    await userEvent.type(draft, 'please check');
    expect(draft).toHaveValue('@Omar Adel please check');
    await userEvent.click(screen.getByRole('button', { name: 'Mention someone: Omar Adel' }));
    expect(draft).toHaveValue('please check');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(api.postMessage).toHaveBeenCalledWith('doc1', 'please check', []);
  });
});
