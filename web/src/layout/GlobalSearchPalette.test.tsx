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
});
