import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../../i18n';
import { UsersPage } from './UsersPage';

/**
 * His section 8: departments, employees and papers are partitioned per location. The list follows the
 * location being worked in, and the one view that spans every location is offered only to the user
 * administrator.
 */
const calls: (string | undefined)[] = [];
const queriesMock = vi.hoisted(() => ({ usersAdmin: vi.fn() }));
vi.mock('../../../shared/api/queries', () => ({
  queries: {
    usersAdmin: (site?: string) => { calls.push(site); return queriesMock.usersAdmin(site); },
    sites: () => Promise.resolve({ items: [
      { id: 'bnf', code: 'BNF', nameEn: 'Banha', nameAr: 'بنها' },
      { id: 'rnf', code: 'RNF', nameEn: 'Rif', nameAr: 'الريف' },
    ] }),
    departments: () => Promise.resolve({ items: [] }),
  },
}));

let admin = true;
vi.mock('../../../shared/auth/AuthContext', () => ({
  ALL_SITES: 'ALL',
  useAuth: () => ({
    // A person who may suspend accounts but not administer them: the page opens, the whole-company view does not.
    can: (action: string) => (admin ? true : action === 'users.suspend'),
    activeSite: 'bnf',
    profile: { id: 'u1', sites: [{ id: 'bnf', code: 'BNF', nameEn: 'Banha', nameAr: 'بنها' }, { id: 'rnf', code: 'RNF', nameEn: 'Rif', nameAr: 'الريف' }], catalog: { roleDetails: [] } },
  }),
}));

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><UsersPage /></MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(() => {
  calls.length = 0; admin = true;
  queriesMock.usersAdmin.mockResolvedValue({ items: [] });
});

describe('the users list follows the location', () => {
  it('asks for the location the person is working in, not the whole company', async () => {
    renderPage();
    await waitFor(() => expect(queriesMock.usersAdmin).toHaveBeenCalled());
    expect(calls[0]).toBe('bnf');
  });

  it('offers every location only to the user administrator', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByLabelText('Location')).toBeTruthy());
    const options = Array.from(screen.getByLabelText('Location').querySelectorAll('option')).map((o) => o.getAttribute('value'));
    expect(options).toContain('all');
  });

  it('gives a person without the user administration right no all-locations view', async () => {
    admin = false;
    renderPage();
    await waitFor(() => expect(queriesMock.usersAdmin).toHaveBeenCalled());
    expect(calls[0]).toBe('bnf');
    expect(document.querySelector('option[value="all"]')).toBeNull();
  });
});
