import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '../../i18n';
import type { DocumentStatus } from '../../shared/api/types';
import { StatusBadge } from './StatusBadge';

const CASES: { status: DocumentStatus; label: string; className: string }[] = [
  { status: 'DRAFT', label: 'Draft', className: 'badge' },
  { status: 'IN_REVIEW', label: 'In review', className: 'badge badge--info' },
  { status: 'AT_PURCHASING', label: 'At purchasing', className: 'badge badge--info' },
  { status: 'RETURNED_TO_ADMIN', label: 'Returned to Accounts Admin', className: 'badge badge--warning' },
  { status: 'RETURNED', label: 'Returned', className: 'badge badge--warning' },
  { status: 'APPROVED', label: 'Approved', className: 'badge badge--success' },
  { status: 'PAID', label: 'Paid', className: 'badge badge--success' },
  { status: 'CANCELLED', label: 'Cancelled', className: 'badge badge--danger' },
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
