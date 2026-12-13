import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import type { PaperPermissionOverview } from '../../shared/api/types';
import { PaperPermissionsPage } from './PaperPermissionsPage';

const queriesMock = vi.hoisted(() => ({
  paperPermissions: vi.fn(),
  setPaperPermissions: vi.fn(),
}));

vi.mock('../../shared/api/queries', () => ({ queries: queriesMock }));

const overview: PaperPermissionOverview = {
  kinds: [
    { code: 'papers.create', direction: 'site', position: 10 },
    { code: 'papers.receive', direction: 'site', position: 20 },
    { code: 'papers.print', direction: 'site', position: 30 },
    { code: 'papers.send', direction: 'route', position: 40 },
  ],
  sites: [
    { id: 's1', code: 'BNF', nameEn: 'BNF', nameAr: 'BNF' },
    { id: 's2', code: 'RNF', nameEn: 'RNF', nameAr: 'RNF' },
  ],
  users: [
    {
      id: 'u1',
      publicId: 'FLW-1',
      fullName: 'Hana Employee',
      roleCodes: ['standard_user'],
      siteIds: ['s1', 's2'],
      grants: [
        { permission: 'papers.create', siteId: 's1', counterpartSiteId: null, siteCode: 'BNF', counterpartSiteCode: null, grantedByName: 'Chadi CFO', createdAt: '2026-12-01T09:00:00Z' },
        { permission: 'papers.print', siteId: 's1', counterpartSiteId: null, siteCode: 'BNF', counterpartSiteCode: null, grantedByName: 'Chadi CFO', createdAt: '2026-12-01T09:00:00Z' },
        { permission: 'papers.print', siteId: 's2', counterpartSiteId: null, siteCode: 'RNF', counterpartSiteCode: null, grantedByName: 'Chadi CFO', createdAt: '2026-12-01T09:00:00Z' },
      ],
    },
  ],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PaperPermissionsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  queriesMock.paperPermissions.mockResolvedValue(overview);
  queriesMock.setPaperPermissions.mockResolvedValue({ grants: [] });
});

describe('PaperPermissionsPage', () => {
  it('shows each person with the rights they hold, factory by factory', async () => {
    renderPage();
    expect(await screen.findByText('Hana Employee')).toBeInTheDocument();
    expect(screen.getByText('FLW-1')).toBeInTheDocument();
    expect(screen.getByText('BNF: Create, Print · RNF: Print')).toBeInTheDocument();
  });

  it('saves exactly the rights the manager ticks, including a send route in one direction', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Set rights' }));
    const dialog = within(await screen.findByRole('dialog'));

    // Each factory has its own row of rights: at BNF creating and printing are on, receiving is off.
    const atBnf = within(dialog.getByRole('heading', { name: /^BNF ·/ }).closest('section') as HTMLElement);
    const atRnf = within(dialog.getByRole('heading', { name: /^RNF ·/ }).closest('section') as HTMLElement);
    expect(atBnf.getByRole('checkbox', { name: 'Create' })).toBeChecked();
    expect(atBnf.getByRole('checkbox', { name: 'Print' })).toBeChecked();
    expect(atBnf.getByRole('checkbox', { name: 'Receive' })).not.toBeChecked();
    expect(atRnf.getByRole('checkbox', { name: 'Create' })).not.toBeChecked();
    expect(atRnf.getByRole('checkbox', { name: 'Print' })).toBeChecked();

    await userEvent.click(atBnf.getByRole('checkbox', { name: 'Print' }));
    await userEvent.click(atBnf.getByRole('checkbox', { name: 'Receive' }));
    // The route BNF to RNF is its own right, and granting it does not grant the way back.
    await userEvent.click(atBnf.getByRole('checkbox', { name: 'RNF' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(queriesMock.setPaperPermissions).toHaveBeenCalledTimes(1));
    const [userId, grants] = queriesMock.setPaperPermissions.mock.calls[0]!;
    expect(userId).toBe('u1');
    expect(new Set((grants as { permission: string; siteId: string; counterpartSiteId: string | null }[]).map((g) => `${g.permission}|${g.siteId}|${g.counterpartSiteId ?? ''}`))).toEqual(
      new Set(['papers.create|s1|', 'papers.print|s2|', 'papers.receive|s1|', 'papers.send|s1|s2']),
    );
  });

  it('says so when an account has no rights at all', async () => {
    queriesMock.paperPermissions.mockResolvedValue({ ...overview, users: [{ ...overview.users[0]!, grants: [] }] });
    renderPage();
    expect(await screen.findByText('No rights')).toBeInTheDocument();
  });
});
