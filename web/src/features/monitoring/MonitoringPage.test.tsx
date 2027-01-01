import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import type { PersonMonitoring } from '../../shared/api/types';
import { MonitoringPage } from './MonitoringPage';

/*
 * His words: "it appears only to Administrator/CFO/GM, or a specific person in the department holding
 * the permission; the normal user sees only who made papers in his department." The narrow view is the
 * person and what he raised: no amounts, nothing that belongs to the finance team's question.
 */

const auth = vi.hoisted(() => ({
  can: vi.fn(),
  value: {
    profile: { sites: [] }, loading: false, restoring: false, signIn: vi.fn(), register: vi.fn(),
    signOut: vi.fn(), hasRole: () => false, can: (a: string) => auth.can(a), activeSite: 'ALL',
    setActiveSite: vi.fn(), canSeeAllSites: true,
  },
}));
const queriesMock = vi.hoisted(() => ({
  monitoringPeople: vi.fn(), monitoringPapers: vi.fn(), userAvatarBlob: vi.fn(),
}));
vi.mock('../../shared/auth/AuthContext', () => ({ useAuth: () => auth.value, ALL_SITES: 'ALL' }));
vi.mock('../../shared/api/queries', () => ({ queries: queriesMock }));

const person: PersonMonitoring = {
  userId: 'u1', publicId: 'FL-001', fullName: 'Hana Employee',
  departmentNameEn: 'Finance', departmentNameAr: 'المالية', siteCodes: ['BNF'],
  counts: { raised: 4, withdrawn: 1, paid: 2, purchasing: 0, withoutAmount: 0 },
  money: [{ currency: 'EGP', raised: 900, withdrawn: 100, paid: 500, purchasing: 0 }],
  waitingOnThem: 1, avgDecisionHours: 2,
  byType: [{
    docTypeId: 't1', code: 'CDV', nameEn: 'Cash Disbursement Voucher', nameAr: 'إذن صرف',
    counts: { raised: 4, withdrawn: 1, paid: 2, purchasing: 0, withoutAmount: 0 },
    money: [{ currency: 'EGP', raised: 900, withdrawn: 100, paid: 500, purchasing: 0 }],
  }],
} as PersonMonitoring;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/monitoring']}>
        <Routes><Route path="/monitoring" element={<MonitoringPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  queriesMock.monitoringPeople.mockResolvedValue({ year: 2027, scope: 'department', items: [person] });
  queriesMock.userAvatarBlob.mockResolvedValue(null);
  queriesMock.monitoringPapers.mockResolvedValue({ items: [
    { id: 'd1', number: 'CDV-14', typeCode: 'CDV', typeNameEn: 'Cash Disbursement Voucher', typeNameAr: 'إذن صرف',
      status: 'CANCELLED', amount: '250.00', currency: 'EGP', createdAt: '2027-01-04T09:00:00Z',
      personName: 'Hana Employee', personId: 'u1' },
  ] });
});

describe('the narrow monitoring view', () => {
  it('opens for a normal user and shows who raised papers, without the money', async () => {
    auth.can.mockImplementation((action: string) => action === 'monitoringDepartment');
    renderPage();
    expect(await screen.findByText('Hana Employee')).toBeInTheDocument();
    expect(screen.getByText('You see the people of your own department, and how many papers each one raised.')).toBeInTheDocument();
    // The raised figure is there; the amount columns and the definitions of the finance view are not.
    // The header names the measure, so the cell is the number alone.
    const row = screen.getByText('Hana Employee', { selector: '.monitoring__name' }).closest('tr') as HTMLElement;
    expect(within(row).getByText('4')).toBeInTheDocument();
    expect(screen.queryByText(/EGP/)).toBeNull();
    // The narrow view offers the one module that answers his question, never the finance team's set.
    expect(screen.queryByText('Withdrawal')).toBeNull();
    expect(screen.getAllByText('Papers raised').length).toBeGreaterThan(0);
  });

  it('keeps the finance view as it was for a person who holds it', async () => {
    auth.can.mockImplementation((action: string) => action === 'monitoring');
    queriesMock.monitoringPeople.mockResolvedValue({ year: 2027, scope: 'all', items: [person] });
    renderPage();
    expect((await screen.findAllByText('Hana Employee')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/You see the people of your own department/)).toBeNull();
    expect(screen.getAllByText('Withdrawal').length).toBeGreaterThan(0);
  });

  it('opens the papers behind a module instead of explaining it', async () => {
    auth.can.mockImplementation((action: string) => action === 'monitoring');
    queriesMock.monitoringPeople.mockResolvedValue({ year: 2027, scope: 'all', items: [person] });
    renderPage();
    await screen.findAllByText('Hana Employee');
    fireEvent.click(screen.getByRole('button', { name: /Withdrawal/ }));
    expect(await screen.findByText('CDV-14')).toBeInTheDocument();
    expect(queriesMock.monitoringPapers).toHaveBeenCalledWith(2027, 'withdrawn', 'ALL', '', '');
  });

  it('gives each person a card of his own with his photo, name, ID and his types', async () => {
    auth.can.mockImplementation((action: string) => action === 'monitoring');
    queriesMock.monitoringPeople.mockResolvedValue({ year: 2027, scope: 'all', items: [person] });
    renderPage();
    const card = (await screen.findAllByText(/FL-001/)).map((el) => el.closest('.monitoring__matrix-card')).find(Boolean) as HTMLElement;
    expect(card).toBeTruthy();
    expect(within(card).getByText('Hana Employee')).toBeInTheDocument();
    // His own type, with the four measures in one row.
    const row = within(card).getByText('Cash Disbursement Voucher').closest('tr') as HTMLElement;
    expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['4', '1', '2', '0']);
  });

  it('exports the table on screen as a spreadsheet file', async () => {
    auth.can.mockImplementation((action: string) => action === 'monitoring');
    queriesMock.monitoringPeople.mockResolvedValue({ year: 2027, scope: 'all', items: [person] });
    const created: Blob[] = [];
    const original = URL.createObjectURL;
    URL.createObjectURL = (blob: Blob) => { created.push(blob); return 'blob:test'; };
    renderPage();
    await screen.findAllByText('Hana Employee');
    fireEvent.click(screen.getByRole('button', { name: /Export this table/ }));
    URL.createObjectURL = original;
    expect(created).toHaveLength(1);
    const text = await created[0]!.text();
    expect(text).toContain('Hana Employee');
    expect(text).toContain('FL-001');
  });

  it('narrows the year to a month range and asks the server for it', async () => {
    auth.can.mockImplementation((action: string) => action === 'monitoring');
    queriesMock.monitoringPeople.mockResolvedValue({ year: 2027, scope: 'all', items: [person] });
    renderPage();
    await screen.findAllByText('Hana Employee');
    fireEvent.change(screen.getByLabelText('From month'), { target: { value: '3' } });
    // The screen shows its skeleton while the narrowed request is in flight, then the rows again.
    await screen.findAllByText('Hana Employee');
    fireEvent.change(screen.getByLabelText('To month'), { target: { value: '6' } });
    await screen.findAllByText('Hana Employee');
    expect(queriesMock.monitoringPeople).toHaveBeenLastCalledWith(2027, 'ALL', '3', '6');
  });

  it('refuses the screen to a person who holds neither capability', () => {
    auth.can.mockReturnValue(false);
    renderPage();
    expect(queriesMock.monitoringPeople).not.toHaveBeenCalled();
  });
});
