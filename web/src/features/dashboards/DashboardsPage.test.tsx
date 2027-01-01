import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import type { DashboardSummary } from '../../shared/api/types';
import { DashboardsPage } from './DashboardsPage';

const auth = vi.hoisted(() => ({
  can: vi.fn(),
  value: {
    profile: null,
    loading: false,
    restoring: false,
    signIn: vi.fn(),
    register: vi.fn(),
    signOut: vi.fn(),
    hasRole: () => false,
    can: (action: string) => auth.can(action),
    activeSite: 'ALL',
    setActiveSite: vi.fn(),
    canSeeAllSites: true,
  },
}));

const queriesMock = vi.hoisted(() => ({ dashboard: vi.fn(), cycleHealth: vi.fn() }));

vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('../../shared/api/queries', () => ({ queries: queriesMock }));

const summary: DashboardSummary = {
  byDepartment: [
    { departmentId: 'dep1', nameEn: 'Finance', nameAr: 'المالية', count: 3, amount: '900.00' },
    { departmentId: 'dep2', nameEn: 'Operations', nameAr: 'العمليات', count: 2, amount: '100.00' },
  ],
  pendingByStage: [{ stepNo: 1, roleCode: 'cfo', count: 4 }],
  byTypeMonth: [
    { month: '2026-11', typeCode: 'PR', count: 5 },
    { month: '2026-11', typeCode: 'CDV', count: 1 },
    { month: '2026-10', typeCode: 'PR', count: 2 },
  ],
  byMonth: [],
  returnedRate: { submitted: 10, returned: 2 },
  accepted: 7,
  avgApprovalByStage: [{ stepNo: 1, roleCode: 'cfo', avgHours: 5, count: 4 }],
  avgDecisionHours: 5,
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/dashboards']}>
        <Routes>
          <Route path="/dashboards" element={<DashboardsPage />} />
          <Route path="/" element={<div>HOME PAGE</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function kpiValue(label: string) {
  const labelEl = screen.getByText(label, { selector: '.dash-kpi__label' });
  const card = labelEl.closest('.dash-kpi');
  if (!card) throw new Error(`no KPI card for ${label}`);
  return within(card as HTMLElement).getByText((_, el) => el?.classList.contains('dash-kpi__value') ?? false);
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.can.mockImplementation((action: string) => action === 'dashboards');
  queriesMock.dashboard.mockResolvedValue(summary);
  queriesMock.cycleHealth.mockResolvedValue({ items: [], months: 6 });
});

describe('DashboardsPage', () => {
  it('renders KPI cards computed from the summary', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Dashboards' })).toBeInTheDocument();

    expect(kpiValue('Total documents')).toHaveTextContent('5'); // 3 + 2 across departments
    expect(kpiValue('Waiting for a decision')).toHaveTextContent('4'); // pending by stage
    expect(kpiValue('Finished and accepted')).toHaveTextContent('7');
    expect(kpiValue('Returned rate')).toHaveTextContent('20%'); // 2 of 10
    expect(kpiValue('Avg decision time')).toHaveTextContent('5h');
  });

  it('renders the chart sections and the returned-rate detail', async () => {
    renderPage();
    expect(await screen.findByText('By department')).toBeInTheDocument();
    expect(screen.getByText('Pending by stage')).toBeInTheDocument();
    expect(screen.getByText('Submitted per month')).toBeInTheDocument();
    expect(screen.getByText('By document type')).toBeInTheDocument();
    expect(screen.getByText('2 of 10 submitted documents were returned at least once.')).toBeInTheDocument();
    // monthly bars aggregate counts across types: Oct = 2, Nov = 5 + 1
    expect(screen.getByText('Oct')).toBeInTheDocument();
    expect(screen.getByText('Nov')).toBeInTheDocument();
  });

  it('requests six months of data for the active site', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Dashboards' });
    expect(queriesMock.dashboard).toHaveBeenCalledTimes(1);
    const [params, site] = queriesMock.dashboard.mock.calls[0]!;
    expect(params.get('months')).toBe('6');
    expect(site).toBe('ALL');
  });

  it('redirects home when the user lacks the dashboards capability', () => {
    auth.can.mockReturnValue(false);
    renderPage();
    expect(screen.getByText('HOME PAGE')).toBeInTheDocument();
    expect(queriesMock.dashboard).not.toHaveBeenCalled();
  });

  it('shows an error state when the summary query fails', async () => {
    queriesMock.dashboard.mockRejectedValue(new Error('boom'));
    renderPage();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('shows the loading skeleton while the summary is pending', () => {
    queriesMock.dashboard.mockReturnValue(new Promise(() => undefined));
    renderPage();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });
});
