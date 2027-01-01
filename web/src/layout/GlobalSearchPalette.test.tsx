import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n';
import { GlobalSearchPalette } from './GlobalSearchPalette';
import { DocumentStatus } from '../shared/api/types';

const queriesMock = vi.hoisted(() => ({ globalSearch: vi.fn() }));
vi.mock('../shared/auth/AuthContext', () => ({ useAuth: () => ({ activeSite: 'ALL' }) }));
vi.mock('../shared/api/queries', () => ({ queries: queriesMock }));

function renderPalette() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <GlobalSearchPalette />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('GlobalSearchPalette (#28)', () => {
  beforeEach(() => {
    queriesMock.globalSearch.mockResolvedValue({
      items: [
        {
          id: 'doc-1', number: 'CDV-BNF-2026-00001', summary: 'Zebraquill payment', status: DocumentStatus.InReview,
          currentStep: 1, typeCode: 'CDV', typeNameEn: 'Cash disbursement', typeNameAr: 'صرف نقدي',
          siteId: 'site-1', siteCode: 'BNF', amount: '777001.50', currency: 'EGP',
          creatorName: 'Hana Employee', updatedAt: '2026-12-28T00:00:00.000Z',
          matchedOn: ['summary', 'amount'], attachmentName: null,
        },
      ],
    });
  });

  it('opens with Ctrl+K, debounces typing, and shows matched fields', async () => {
    renderPalette();
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    const input = screen.getByLabelText('Search papers', { selector: 'input' });
    fireEvent.change(input, { target: { value: 'Z' } });
    fireEvent.change(input, { target: { value: 'Zebraquill' } });
    // Debounced: no request until the typing settles.
    expect(queriesMock.globalSearch).not.toHaveBeenCalled();
    expect(await screen.findByText('Zebraquill payment')).toBeInTheDocument();
    expect(queriesMock.globalSearch).toHaveBeenCalledTimes(1);
    expect(queriesMock.globalSearch).toHaveBeenCalledWith('Zebraquill', 'ALL');
    expect(screen.getByText(/Summary · Amount/)).toBeInTheDocument();
  });

  it('opens a small bar on the side, not a dialog over the screen with a shadow', async () => {
    // His section 7: "Clicking search expands it over the screen with a shadow — wrong. It should be
    // a small fixed bar on the side, the icon unchanged, and you type inside it."
    renderPalette();
    fireEvent.click(screen.getByRole('button', { name: 'Search papers' }));
    const bar = screen.getByRole('search');
    expect(bar.className).toContain('gsearch--docked');
    expect(bar.getAttribute('aria-modal')).toBeNull();
    expect(document.querySelector('.gsearch__overlay')).toBeNull();
    expect(screen.getByLabelText('Search papers', { selector: 'input' })).toBe(bar.querySelector('input'));
  });

  it('shows no unexplained "K" keycap next to the search button', () => {
    renderPalette();
    expect(screen.queryByText(/Ctrl K|⌘K/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Search papers' })).toBeTruthy();
  });

  it('closes from its own close button, since there is no backdrop to click', () => {
    renderPalette();
    fireEvent.click(screen.getByRole('button', { name: 'Search papers' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close search' }));
    expect(screen.queryByRole('search')).toBeNull();
  });
});
