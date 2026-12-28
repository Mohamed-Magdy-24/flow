import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DocumentStatus, DocumentListItem, Paged } from '../../shared/api/types';
import { formatAmount } from '../../shared/format';
import { DocumentTable } from './DocumentTable';
const doc = (over: Partial<DocumentListItem> = {}): DocumentListItem => ({
  id: 'd1',
  number: 'PR-2026-001',
  typeCode: 'PR',
  summary: 'Office chairs for HQ',
  amount: '1500.00',
  currency: 'EGP',
  status: DocumentStatus.InReview,
  currentStep: 2,
  stepRole: 'cfo',
  stepTotal: 3,
  stepSlaHours: 24,
  stepAssignedAt: '2026-12-01T09:00:00Z',
  deadlineDueAt: null,
  version: 1,
  updatedAt: '2026-12-05T10:30:00Z',
  siteCode: 'FAC1',
  creatorName: 'Mona Ali',
  ...over,
});

const page = (items: DocumentListItem[], over: Partial<Paged<DocumentListItem>> = {}): Paged<DocumentListItem> => ({
  items,
  total: items.length,
  page: 1,
  pageSize: 20,
  ...over,
});

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname}</output>;
}

function renderTable(ui: React.ReactElement) {
  return render(
    <MemoryRouter>
      {ui}
      <LocationProbe />
    </MemoryRouter>,
  );
}

describe('DocumentTable', () => {
  it('renders one row per document with number link, type, summary, amount, status and holder', () => {
    renderTable(
      <DocumentTable
        data={page([doc(), doc({ id: 'd2', number: 'CDV-2026-014', typeCode: 'CDV', summary: 'Fuel advance', status: DocumentStatus.Paid })])}
        emptyTitle="Nothing here"
      />,
    );

    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(3); // header + 2 documents

    const first = within(rows[1]!);
    const link = first.getByRole('link', { name: 'PR-2026-001' });
    expect(link).toHaveAttribute('href', '/documents/d1');
    expect(first.getByText('Purchase Requisition')).toBeInTheDocument();
    expect(first.getByText('Office chairs for HQ')).toBeInTheDocument();
    const amountText = formatAmount('1500.00', 'EGP', 'en').replace(/\u00a0/g, ' ');
    expect(first.getByText((c) => c.replace(/\u00a0/g, ' ') === amountText)).toBeInTheDocument();
    expect(first.getByText('In review')).toBeInTheDocument();
    expect(first.getByText(/Stage 2 · CFO/)).toBeInTheDocument();
    expect(first.getByText('FAC1')).toBeInTheDocument();
    expect(first.getByText('Mona Ali')).toBeInTheDocument();

    const second = within(rows[2]!);
    expect(second.getByText('Cash Disbursement Voucher')).toBeInTheDocument();
    expect(second.getByText('Paid')).toBeInTheDocument();
  });

  it('shows the draft label instead of a link for documents without a number', () => {
    renderTable(<DocumentTable data={page([doc({ number: null, status: DocumentStatus.Draft })])} emptyTitle="Nothing here" />);
    const row = screen.getAllByRole('row')[1]!;
    // both the number cell (draft placeholder) and the status badge read "Draft"
    expect(within(row).getAllByText('Draft')).toHaveLength(2);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('navigates to the document when a row is clicked', async () => {
    const user = userEvent.setup();
    renderTable(<DocumentTable data={page([doc()])} emptyTitle="Nothing here" />);
    await user.click(screen.getByText('Office chairs for HQ'));
    expect(screen.getByTestId('path')).toHaveTextContent('/documents/d1');
  });

  it('renders the empty state and no table when there are no items', () => {
    renderTable(<DocumentTable data={page([])} emptyTitle="No documents match these filters." emptyBody="Create a document or change the filters." />);
    expect(screen.getByText('No documents match these filters.')).toBeInTheDocument();
    expect(screen.getByText('Create a document or change the filters.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('wires selection checkboxes to the selection callbacks', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onToggleAll = vi.fn();
    const items = [doc(), doc({ id: 'd2', number: 'PR-2026-002' })];
    renderTable(
      <DocumentTable data={page(items)} emptyTitle="Nothing here" selection={{ selected: new Set(['d1']), onToggle, onToggleAll }} />,
    );

    const rowBoxes = screen.getAllByRole('checkbox', { name: 'Select document' });
    expect(rowBoxes[0]).toBeChecked();
    expect(rowBoxes[1]).not.toBeChecked();

    await user.click(rowBoxes[1]!);
    expect(onToggle).toHaveBeenCalledWith('d2');

    await user.click(screen.getByRole('checkbox', { name: 'Select all on this page' }));
    expect(onToggleAll).toHaveBeenCalledWith(['d1', 'd2'], true);
  });

  it('shows the pager only when the total exceeds the page size and reports page changes', async () => {
    const user = userEvent.setup();
    const onPage = vi.fn();
    const items = Array.from({ length: 10 }, (_, i) => doc({ id: `d${i + 1}`, number: `PR-2026-00${i + 1}` }));
    renderTable(<DocumentTable data={page(items, { total: 25, pageSize: 10 })} emptyTitle="Nothing here" onPage={onPage} />);

    expect(screen.getByText('1 to 10 of 25')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPage).toHaveBeenCalledWith(2);
  });

  it('hides the pager when everything fits on one page', () => {
    renderTable(<DocumentTable data={page([doc()], { total: 1, pageSize: 20 })} emptyTitle="Nothing here" onPage={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  });
});
