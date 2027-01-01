import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DocumentStatus } from '../../shared/api/types';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import type { PrintSheet } from '../../shared/api/types';
import { PrintSheetPage } from './PrintSheetPage';
const queriesMock = vi.hoisted(() => ({ printSheet: vi.fn(), recordPrint: vi.fn() }));
vi.mock('../../shared/api/queries', () => ({ queries: queriesMock }));

const sheet = {
  detail: {
    id: '11111111-1111-1111-1111-111111111111',
    number: 'CDV-2026-000001',
    typeCode: 'CDV',
    status: DocumentStatus.Approved,
    currentStatus: { nameEn: 'Approved', nameAr: 'معتمد' },
    summary: 'كهرباء المصنع',
    amount: '1200.00',
    currency: 'EGP',
    siteCode: 'BNF',
    siteNameEn: 'Beni Suef',
    siteNameAr: 'بني سويف',
    creatorName: 'Mohamed Magdy',
    createdAt: '2026-12-01T10:00:00.000Z',
    revision: 1,
    payload: {},
    workflowSteps: [{ stepNo: 1, roleCode: 'cfo' }],
    steps: [],
  },
  typeNameEn: 'Cash voucher',
  typeNameAr: 'قسيمة صرف نقدية',
  fields: [],
  signatures: [],
} as unknown as PrintSheet;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/documents/11111111-1111-1111-1111-111111111111/print']}>
        <Routes>
          <Route path="/documents/:id/print" element={<PrintSheetPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('ar');
  queriesMock.printSheet.mockResolvedValue(sheet);
});

describe('the printed sheet in Arabic', () => {
  it('is Arabic and right to left', async () => {
    const { container } = renderPage();
    expect(await screen.findByText('البيان')).toBeInTheDocument();
    // The sheet now also offers the approvals as a part to tick, so the heading is asked for by role.
    expect(screen.getByRole('heading', { name: 'الاعتمادات' })).toBeInTheDocument();
    expect(screen.getByText('رجوع إلى الورقة')).toBeInTheDocument();
    expect(screen.getByText('قسيمة صرف نقدية')).toBeInTheDocument();
    expect(screen.queryByText('Summary')).toBeNull();
    expect(container.querySelector('.sheet-page')?.getAttribute('dir')).toBe('rtl');
  });
});
