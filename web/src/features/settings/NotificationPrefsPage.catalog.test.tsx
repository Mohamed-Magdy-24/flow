import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { NotificationPrefsPage } from './NotificationPrefsPage';

const queriesMock = vi.hoisted(() => ({
  notificationPrefs: vi.fn(),
  setNotificationPref: vi.fn(),
  pushStatus: vi.fn(),
  quietHours: vi.fn(),
  setQuietHours: vi.fn(),
}));
vi.mock('../../shared/api/queries', () => ({ queries: queriesMock }));

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><NotificationPrefsPage /></MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  // The server's answer is the list: an event the screen never knew, and one it does, with a mute.
  queriesMock.notificationPrefs.mockResolvedValue({ muted: ['approved'], events: ['approved', 'new_member', 'security_password_reset'] });
  queriesMock.pushStatus.mockResolvedValue({ supported: false, subscribed: false });
  queriesMock.quietHours.mockResolvedValue({ enabled: false, from: null, to: null, timezone: null });
});

/**
 * His section 15: "A notification for everything and every possible case in the whole application".
 * The screen draws the server's own catalog, so an event cannot exist without a row to mute it.
 */
describe('the notification preferences screen', () => {
  it('lists every event the server sends, including ones added after the screen was written', async () => {
    renderPage();
    expect(await screen.findByText('A new member joins my department')).toBeInTheDocument();
    expect(screen.getByText('A password was reset')).toBeInTheDocument();
    expect(screen.getByText('Approved')).toBeInTheDocument();
  });

  it('shows no event the server did not send', async () => {
    renderPage();
    await screen.findByText('A new member joins my department');
    expect(screen.queryByText('Paid')).toBeNull();
  });

  it('mutes an event through the server when it is switched off', async () => {
    renderPage();
    const row = await screen.findByText('A new member joins my department');
    const box = row.closest('label')!.querySelector('input')!;
    fireEvent.click(box);
    await waitFor(() => expect(queriesMock.setNotificationPref).toHaveBeenCalledWith('new_member', true));
  });
});
