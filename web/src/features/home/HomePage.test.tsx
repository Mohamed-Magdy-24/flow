import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import '../../i18n';
import { HomePage } from './HomePage';

const api = vi.hoisted(() => ({ inbox: vi.fn(), documents: vi.fn(), dashboard: vi.fn() }));
vi.mock('../../shared/api/queries', () => ({ queries: api }));
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => ({ profile: null, can: () => true }) }));

function showHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><HomePage /></MemoryRouter></QueryClientProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  api.documents.mockResolvedValue({ total: 3, items: [] });
  api.dashboard.mockResolvedValue({ byMonth: [], pendingByStage: [], returnedRate: { submitted: 0, returned: 0 } });
});

it('omits the greeting counts and approval chip until the response succeeds', async () => {
  let resolve!: (value: { total: number }) => void;
  api.inbox.mockReturnValue(new Promise((done) => { resolve = done; }));
  const { container } = showHome();
  await waitFor(() => expect(api.inbox).toHaveBeenCalled());
  expect(screen.queryByText(/waiting for your action/i)).not.toBeInTheDocument();
  expect(container.querySelector('.pill__chip')).toBeNull();
  resolve({ total: 0 });
  expect(await screen.findByText('0 waiting for your action. 6 documents of yours are open.')).toBeInTheDocument();
  expect(container.querySelector('.pill__chip')?.textContent).toBe('0');
});

it('shows a failure and retry instead of unsupported counts, KPIs or rates', async () => {
  api.inbox.mockRejectedValue(new Error('offline'));
  api.dashboard.mockRejectedValue(new Error('offline'));
  const { container } = showHome();
  expect(await screen.findByText('Your counts could not be loaded just now.')).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: /try again/i })).toBeInTheDocument();
  expect(screen.queryByText(/waiting for your action/i)).not.toBeInTheDocument();
  expect(container.querySelector('.pill__chip, .hero__kpiv, .stagemix')).toBeNull();
  expect(screen.queryByText(/documents in the pipeline|were never returned/i)).not.toBeInTheDocument();
});
