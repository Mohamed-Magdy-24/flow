import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import type { DecisionTimeReport } from '../../shared/api/types';
import { DecisionTimePage } from './DecisionTimePage';

/*
 * His words: "a card for each person with his photo, name, meter/percentage, and the time he spent on
 * each paper, side by side" and "clicking average decision time opens a page: how long the paper took with
 * each approver, who delayed the paper, and who holds the paper now exactly".
 */

const auth = vi.hoisted(() => ({
  can: vi.fn(),
  value: {
    profile: { sites: [] }, loading: false, restoring: false, signIn: vi.fn(), register: vi.fn(),
    signOut: vi.fn(), hasRole: () => false, can: (a: string) => auth.can(a), activeSite: 'ALL',
    setActiveSite: vi.fn(), canSeeAllSites: true,
  },
}));
const queriesMock = vi.hoisted(() => ({ decisionTime: vi.fn() }));
const downloadMock = vi.hoisted(() => vi.fn(async (_path: string, _name: string) => undefined));
vi.mock('../../shared/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../shared/api/client')>()),
  downloadFile: downloadMock,
}));
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => auth.value, ALL_SITES: 'ALL' }));
vi.mock('../../shared/api/queries', () => ({ queries: queriesMock }));

const report: DecisionTimeReport = {
  people: [
    {
      userId: 'u1', name: 'Mona Adel', roleCode: 'cfo', hasPhoto: false, decidedCount: 3, avgHours: 9, totalHours: 27,
      papers: [{
        documentId: 'd1', number: 'CDV-14', typeCode: 'CDV', typeNameEn: 'Cash Disbursement Voucher',
        typeNameAr: 'إذن صرف نقدي', stepNo: 1, roleCode: 'cfo', from: '2026-12-01T09:00:00Z',
        to: '2026-12-01T18:00:00Z', hours: 9, decision: 'approved', currentStepNo: 2, currentHolder: 'dept_manager',
      }],
    },
    {
      userId: 'u2', name: 'Ali Hassan', roleCode: 'dept_manager', hasPhoto: false, decidedCount: 1, avgHours: 2, totalHours: 2,
      papers: [],
    },
  ],
  byType: [{ typeCode: 'CDV', nameEn: 'Cash Disbursement Voucher', nameAr: 'إذن صرف نقدي', avgHours: 9, count: 3 }],
  truncated: false,
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/dashboards/decision-time']}>
        <Routes><Route path="/dashboards/decision-time" element={<DecisionTimePage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.can.mockReturnValue(true);
  queriesMock.decisionTime.mockResolvedValue(report);
});

describe('the average-decision page', () => {
  it('gives each person a card with his name, his average, and the meter drawn against the slowest', async () => {
    renderPage();
    const mona = (await screen.findByText('Mona Adel')).closest('.decision-card') as HTMLElement;
    const ali = screen.getByText('Ali Hassan').closest('.decision-card') as HTMLElement;
    expect(mona.querySelector('.decision-card__avg')?.textContent).toBe('9h');
    expect(ali.querySelector('.decision-card__avg')?.textContent).toBe('2h');
    // 9h is the slowest on the page, so its meter is full and the 2h card is a fraction of it.
    expect(mona.querySelector('.decision-card__fill')).toHaveStyle({ inlineSize: '100%' });
    expect(ali.querySelector('.decision-card__fill')).toHaveStyle({ inlineSize: '22%' });
  });

  it('shows the paper behind the average: from when to when, and who holds it now', async () => {
    renderPage();
    await screen.findByText('Mona Adel');
    const paper = screen.getByText('CDV-14').closest('.decision-paper') as HTMLElement;
    expect(within(paper).getByText(/→/)).toBeInTheDocument();
    expect(within(paper).getByText(/dept_manager/)).toBeInTheDocument();
    expect(paper.querySelector('a')?.getAttribute('href')).toBe('/documents/d1');
  });

  it('exports the second Excel from the server, named Average Decision Time', async () => {
    renderPage();
    await screen.findByText('Mona Adel');
    const button = screen.getByRole('button', { name: /Average Decision Time/i });
    button.click();
    expect(downloadMock).toHaveBeenCalledWith('/dashboards/decision-time?download=1', expect.stringContaining('average-decision-time-'));
    expect(downloadMock.mock.calls[0]![1]).toMatch(/\.xlsx$/);
  });

  it('sends a person without the dashboards capability home', () => {
    auth.can.mockReturnValue(false);
    renderPage();
    expect(queriesMock.decisionTime).not.toHaveBeenCalled();
  });
});
