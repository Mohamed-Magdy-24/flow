import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Sidebar } from './Sidebar';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) =>
      ({
        'app.name': 'Flow',
        'nav.collapseSidebar': 'Collapse sidebar',
        'nav.expandSidebar': 'Expand sidebar',
        'nav.home': 'Home',
        'nav.search': 'Search papers',
        'sidebar.noLocationYet': 'No location yet',
      })[key] ?? key,
    i18n: { language: 'en' },
  }),
}));
const authState = vi.hoisted(() => ({
  sites: [{ id: 's1', code: 'BNF', nameEn: 'BNF', nameAr: 'BNF' }] as { id: string; code: string; nameEn: string; nameAr: string }[],
}));
vi.mock('../shared/auth/AuthContext', () => ({
  ALL_SITES: '__all__',
  useAuth: () => ({
    profile: { id: 'u1', fullName: 'Magdy', hasAvatar: false, roles: ['standard_user'], sites: authState.sites, integrations: { usable: 0 } },
    can: () => false,
    activeSite: 's1',
    setActiveSite: vi.fn(),
    canSeeAllSites: false,
  }),
}));
vi.mock('../shared/api/queries', () => ({
  queries: {
    types: async () => ({ items: [] }),
    inbox: async () => ({ total: 0 }),
    notifications: async () => ({ unread: 0 }),
    dmList: async () => ({ unreadTotal: 0 }),
    documents: async () => ({ total: 0 }),
  },
}));

function renderSidebar(collapsed: boolean, onToggleCollapsed = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Sidebar open={false} collapsed={collapsed} onToggleCollapsed={onToggleCollapsed} onNavigate={vi.fn()} onSignOut={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, onToggleCollapsed };
}

describe('sidebar collapse control', () => {
  it('sits at the bottom of the rail, after the footer, and collapses on click', () => {
    const { container, onToggleCollapsed } = renderSidebar(false);
    const button = screen.getByRole('button', { name: 'Collapse sidebar' });
    expect(button.getAttribute('aria-expanded')).toBe('true');
    // Last control in the rail: nothing follows it but the scroll indicator.
    const rail = container.querySelector('.sidebar')!;
    expect(rail.lastElementChild).toBe(button);
    expect(container.querySelector('.sidebar__brand .sidebar__collapse')).toBeNull();
    fireEvent.click(button);
    expect(onToggleCollapsed).toHaveBeenCalledTimes(1);
  });

  it('offers expand, names the rail collapsed, and tooltips the icons', () => {
    const { container, onToggleCollapsed } = renderSidebar(true);
    const button = screen.getByRole('button', { name: 'Expand sidebar' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('.sidebar')?.getAttribute('data-collapsed')).toBe('true');
    expect(screen.getByRole('link', { name: /Home/ }).getAttribute('title')).toBe('Home');
    fireEvent.click(button);
    expect(onToggleCollapsed).toHaveBeenCalledTimes(1);
  });
});

/**
 * The rail answers with the same capabilities the routes check. This mock holds no capability at
 * all, which is the narrow-role case his rules are about: the rail shows the person's own work and
 * offers no door to administration he could not open.
 */
describe('a person with no capability is offered no administration', () => {
  it('shows his own work and no settings door at all', () => {
    const { container } = renderSidebar(false);
    expect(screen.getByRole('link', { name: /Home/ })).toBeTruthy();
    expect(container.querySelector('a[href="/settings"]')).toBeNull();
    expect(container.querySelector('a[href="/settings/document-types"]')).toBeNull();
    expect(container.querySelector('a[href="/settings/users"]')).toBeNull();
    expect(container.querySelector('a[href="/settings/roles"]')).toBeNull();
    expect(screen.queryByText('nav.administration')).toBeNull();
  });
});

describe('the brand and the location switch', () => {
  it('puts the product name beside the logo', () => {
    authState.sites = [{ id: 's1', code: 'BNF', nameEn: 'BNF', nameAr: 'BNF' }];
    renderSidebar(false);
    expect(screen.getByText('Flow')).toBeInTheDocument();
  });

  it('cannot be clicked before the first location exists, and says so', () => {
    authState.sites = [];
    renderSidebar(false);
    const site = screen.getByLabelText('topbar.factory') as HTMLSelectElement;
    expect(site.disabled).toBe(true);
    expect(screen.getByText('No location yet')).toBeInTheDocument();
    authState.sites = [{ id: 's1', code: 'BNF', nameEn: 'BNF', nameAr: 'BNF' }];
  });

  it('offers the locations once one exists', () => {
    authState.sites = [{ id: 's1', code: 'BNF', nameEn: 'BNF', nameAr: 'BNF' }];
    renderSidebar(false);
    const site = screen.getByLabelText('topbar.factory') as HTMLSelectElement;
    expect(site.disabled).toBe(false);
    expect(screen.queryByText('No location yet')).toBeNull();
  });

  it('shows no keyboard mark beside the search, which he did not understand', () => {
    renderSidebar(false);
    expect(screen.queryByText('⌘K')).toBeNull();
  });
});
