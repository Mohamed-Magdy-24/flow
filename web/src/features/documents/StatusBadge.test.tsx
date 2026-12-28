import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DocumentStatus } from '../../shared/api/types';
import { StatusBadge } from './StatusBadge';
const CASES: { status: DocumentStatus; label: string; className: string }[] = [
  { status: DocumentStatus.Draft, label: 'Draft', className: 'badge' },
  { status: DocumentStatus.InReview, label: 'In review', className: 'badge badge--info' },
  { status: DocumentStatus.AtPurchasing, label: 'At purchasing', className: 'badge badge--info' },
  { status: DocumentStatus.ReturnedToAdmin, label: 'Returned to Accounts Admin', className: 'badge badge--warning' },
  { status: DocumentStatus.Returned, label: 'Returned', className: 'badge badge--warning' },
  { status: DocumentStatus.Approved, label: 'Approved', className: 'badge badge--success' },
  { status: DocumentStatus.Paid, label: 'Paid', className: 'badge badge--success' },
  { status: DocumentStatus.Cancelled, label: 'Cancelled', className: 'badge badge--danger' },
];

describe('StatusBadge', () => {
  it.each(CASES)('renders the translated label with the right tone for $status', ({ status, label, className }) => {
    render(<StatusBadge status={status} />);
    const badge = screen.getByText(label);
    expect(badge).toHaveClass(className);
  });

  it('covers every document status exactly once', () => {
    expect(new Set(CASES.map((c) => c.status)).size).toBe(8);
  });
});
