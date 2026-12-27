import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import type { BudgetLine } from '../../shared/api/types';
import { BudgetsPage } from './BudgetsPage';

/**
 * The main use of a budget is a finance manager setting the ceilings for the year before anybody
 * spends anything. On a fresh install nothing has an amount yet, so the way in has to exist at zero:
 * a page that only lists lines with money on them has no first line to set.
 */
const auth = vi.hoisted(() => ({ value: { can: (() => false) as (capability: string) => boolean } }));
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => auth.value }));

const apiMock = vi.hoisted(() => vi.fn());
vi.mock('../../shared/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/client')>();
  return { ...actual, api: apiMock };
});

const line = (over: Partial<BudgetLine> = {}): BudgetLine => ({
  departmentId: 'dep1',
  departmentNameEn: 'Production',
  departmentNameAr: 'الإنتاج',
  docTypeId: 'type1',
  typeCode: 'CDV',
  typeNameEn: 'Cash Disbursement Voucher',
  typeNameAr: 'إذن صرف نقدية',
  fiscalYear: new Date().getFullYear(),
  currency: 'EGP',
  allocated: 0,
  spent: 0,
  consumed: 0,
  remaining: 0,
  ...over,
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BudgetsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.value = { can: () => true };
});

describe('the way in to the first budget line', () => {
  it('offers a department and type with nothing set yet, so the first ceiling can be set', async () => {
    apiMock.mockResolvedValue({ items: [line()] });
    renderPage();
    expect(await screen.findByLabelText('Allocated amount for Cash Disbursement Voucher')).toBeInTheDocument();
    expect(screen.queryByText('No budget lines for this year yet')).not.toBeInTheDocument();
    // No ceiling and no remaining figure are the same fact, so the two cells say the same thing.
    expect(screen.getAllByText('No limit')).toHaveLength(2);
    expect(screen.queryByText('Not set')).not.toBeInTheDocument();
    expect(screen.queryByText('Set an amount on a department and type to start tracking it.')).not.toBeInTheDocument();
  });

  it('saves the ceiling a budget manager types into a line that had no amount', async () => {
    apiMock.mockResolvedValue({ items: [line()] });
    renderPage();
    const input = await screen.findByLabelText('Allocated amount for Cash Disbursement Voucher');
    await userEvent.clear(input);
    await userEvent.type(input, '5000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(apiMock.mock.calls.some(([, options]) => (options as { method?: string })?.method === 'PUT')).toBe(true));
    const [path, options] = apiMock.mock.calls.find(([, options]) => (options as { method?: string })?.method === 'PUT')! as [string, { method: string; body: {[key: string]: unknown} }];
    expect(path).toBe('/budgets');
    expect(options.body).toMatchObject({ departmentId: 'dep1', docTypeId: 'type1', allocated: 5000, currency: 'EGP' });
  });

  it('still hides empty lines from someone who cannot manage budgets', async () => {
    auth.value = { can: () => false };
    apiMock.mockResolvedValue({ items: [line()] });
    renderPage();
    expect(await screen.findByText('No budget lines for this year yet')).toBeInTheDocument();
    expect(screen.queryByLabelText('Allocated amount for Cash Disbursement Voucher')).not.toBeInTheDocument();
  });
});
