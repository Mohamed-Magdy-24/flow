import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { PersonProfilePage } from './PersonProfilePage';

/**
 * His section 15: the new-member notice opens the person's profile - name, ID and department. The
 * figures belong to the monitoring screen and appear only when the server sends them.
 */
const person = {
  id: 'u1', fullName: 'Nour New Member', publicId: 'FL-2044', hasAvatar: false, jobTitle: null,
  departmentNameEn: 'Production', departmentNameAr: 'الإنتاج',
  sites: [{ id: 's1', code: 'BNF', nameEn: 'Banha', nameAr: 'بنها' }],
  roles: ['standard_user'], figures: null as unknown,
};
const profile = vi.hoisted(() => ({ personProfile: vi.fn() }));
vi.mock('../../shared/api/queries', () => ({ queries: { personProfile: (id: string) => profile.personProfile(id) } }));

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={['/people/u1']}>
      <Routes><Route path="/people/:id" element={<PersonProfilePage />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(async () => { await i18n.changeLanguage('en'); profile.personProfile.mockReset(); });

describe('a colleague\'s profile', () => {
  it('names the person, their Flow ID, department and locations', async () => {
    profile.personProfile.mockResolvedValue({ ...person });
    renderPage();
    await waitFor(() => expect(screen.getByText('FL-2044')).toBeTruthy());
    expect(screen.getByRole('heading', { name: 'Nour New Member' })).toBeTruthy();
    expect(screen.getByText('Production')).toBeTruthy();
    expect(screen.getByText('Banha')).toBeTruthy();
  });

  it('shows no figures when the server sends none, and says where they live', async () => {
    profile.personProfile.mockResolvedValue({ ...person });
    renderPage();
    await waitFor(() => expect(screen.getByText(/figures stay in per-person monitoring/)).toBeTruthy());
    expect(screen.queryByText('Papers raised')).toBeNull();
  });

  it('shows the figures for a viewer the server gives them to', async () => {
    profile.personProfile.mockResolvedValue({ ...person, figures: { counts: { raised: 4, approved: 3 }, waitingOnThem: 2 } });
    renderPage();
    await waitFor(() => expect(screen.getByText('Papers raised')).toBeTruthy());
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });
});
