import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import type { DashboardSummary } from '../../shared/api/types';
import { DashboardsPage } from './DashboardsPage';

/*
 * His words for the panel: "everything in them is clickable and opens its page: total documents opens
 * My Documents, awaiting decision opens the waiting papers, return rate opens all returned papers",
 * and "submitted in the last 6 months is not understood - what is meant is what finished and was
 * accepted". So each counter is a door, and the accepted counter counts papers, not a window.
 */

const auth = vi.hoisted(() => ({
  can: vi.fn(),
  value: {
    profile: null, loading: false, restoring: false, signIn: vi.fn(), register: vi.fn(), signOut: vi.fn(),
    hasRole: () => false, can: (action: string) => auth.can(action), activeSite: 'ALL', setActiveSite: vi.fn(),
    canSeeAllSites: true,
  },
}));
const queriesMock = vi.hoisted(() => ({ dashboard: vi.fn(), cycleHealth: vi.fn() }));
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('../../shared/api/queries', () => ({ queries: queriesMock }));

const summary: DashboardSummary = {
  byDepartment: [{ departmentId: 'dep1', nameEn: 'Finance', nameAr: 'المالية', count: 3, amount: '900.00' }],
  pendingByStage: [{ stepNo: 1, roleCode: 'cfo', count: 4 }],
  byTypeMonth: [{ month: '2026-11', typeCode: 'CDV', count: 1 }],
  byMonth: [],
  returnedRate: { submitted: 10, returned: 2 },
  accepted: 12,
  avgApprovalByStage: [],
  avgDecisionHours: 5,
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/dashboards']}>
        <Routes>
          <Route path="/dashboards" element={<DashboardsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The link a counter plate points at, or null when the plate is not a door. */
function plateHref(label: string): string | null {
  const plate = screen.getByText(label, { selector: '.dash-kpi__label' }).closest('.dash-kpi');
  if (!plate) throw new Error(`no counter for ${label}`);
  return plate.closest('a')?.getAttribute('href') ?? null;
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.can.mockImplementation((action: string) => action === 'dashboards');
  queriesMock.dashboard.mockResolvedValue(summary);
  queriesMock.cycleHealth.mockResolvedValue({ items: [], months: 6 });
});

describe('the dashboard counters are doors', () => {
  it('opens the document list from every counter that names one', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Dashboards' });
    expect(plateHref('Total documents')).toBe('/documents/all');
    expect(plateHref('Waiting for a decision')).toBe('/documents/all?status=IN_REVIEW');
    expect(plateHref('Finished and accepted')).toBe('/documents/all?status=APPROVED');
    expect(plateHref('Returned rate')).toBe('/documents/all?status=RETURNED');
  });

  it('counts finished-and-accepted papers from the summary, not a six-month window', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Dashboards' });
    const plate = screen.getByText('Finished and accepted').closest('.dash-kpi') as HTMLElement;
    expect(within(plate).getByText('12')).toBeInTheDocument();
    expect(within(plate).getByText('every approved or paid paper, all time')).toBeInTheDocument();
    expect(within(plate).queryByText(/last 6 months/i)).toBeNull();
  });
});

describe('the lines he named are gone', () => {
  it('drops the aggregation note and the six-month hint from both languages', async () => {
    const en = (await import('../../i18n/en/dashboard.json')).default as { dashboard: Record<string, unknown> };
    const ar = (await import('../../i18n/ar/dashboard.json')).default as { dashboard: Record<string, unknown> };
    for (const file of [en.dashboard, ar.dashboard]) {
      expect(String(file.subtitle)).not.toMatch(/five minutes|خمس/i);
      expect(file).not.toHaveProperty('cycleHealthHint');
      expect(file).not.toHaveProperty('kpi.submittedNote');
    }
  });

  it('shows the simple description under the title instead of the aggregation note', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Dashboards' });
    expect(screen.getByText(/Export gives the same numbers as one Excel file/i)).toBeInTheDocument();
  });
});
