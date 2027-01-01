import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { DocTypesPage } from './DocTypesPage';

/**
 * His line 322: the software is paper-based, so the first screen an administrator opens must tell him
 * what to make first. An installation with no paper type used to show an empty table with a button in
 * the corner; it now says what a paper type is and offers the one action there is.
 */
const items = vi.hoisted(() => ({ value: [] as unknown[] }));

vi.mock('../../shared/auth/AuthContext', () => ({
  ALL_SITES: '__all__',
  useAuth: () => ({ can: () => true, profile: { id: 'u1', sites: [], catalog: { roles: [] } } }),
}));
vi.mock('../../shared/api/queries', () => ({
  queries: {
    adminDocTypes: async () => ({ items: items.value }),
    directory: async () => ({ items: [] }),
  },
}));

const show = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><DocTypesPage /></MemoryRouter>
    </QueryClientProvider>,
  );
};

const paperType = {
  id: 't1', code: 'CDV', nameEn: 'Cash disbursement voucher', nameAr: 'إذن صرف', enabled: true, inFlight: 0,
  minAttachments: 1, isDemo: false, formSchema: { fields: [{ key: 'payee' }] },
  steps: [{ roleCode: 'dept_manager' }],
};

describe('the first screen an administrator opens says what to make first', () => {
  it('tells him what a paper type is and offers to make the first one', async () => {
    items.value = [];
    show();
    expect(await screen.findByText(/No paper type yet/)).toBeTruthy();
    expect(screen.getByText(/the fields it carries, the files it needs/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /New paper type|New type|New/i }).length).toBeGreaterThan(0);
  });

  it('lists the paper types once there are any', async () => {
    items.value = [paperType];
    show();
    expect(await screen.findByText('CDV')).toBeTruthy();
    expect(screen.queryByText(/No paper type yet/)).toBeNull();
  });
});
