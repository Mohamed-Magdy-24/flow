import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { BudgetGroups } from './BudgetGroups';
import type { BudgetGroup } from './useBudgetsPage';

/**
 * A refused line keeps its own reason: the sentence lands on the amount of the row that was refused,
 * and the other rows stay clean. Without this the person reads a banner and has to guess which
 * department and which type the server meant.
 */
const line = (departmentId: string, docTypeId: string) => ({
  departmentId, departmentNameEn: departmentId, departmentNameAr: departmentId,
  docTypeId, typeCode: 'CDV', typeNameEn: 'Cash Disbursement Voucher', typeNameAr: 'إذن صرف',
  fiscalYear: 2027, currency: 'EGP', allocated: 0, spent: 0, consumed: 0, remaining: 0,
});

const groups: BudgetGroup[] = [{
  departmentId: 'dep1', name: 'Production',
  lines: [line('dep1', 'type1')],
  allocated: 0, spent: 0, consumed: 0, remaining: 0, currency: 'EGP',
}, {
  departmentId: 'dep2', name: 'Quality',
  lines: [line('dep2', 'type2')],
  allocated: 0, spent: 0, consumed: 0, remaining: 0, currency: 'EGP',
}];

const save = { isPending: false, mutate: vi.fn() };

describe('the refused line carries the sentence', () => {
  it('marks the amount of the refused row only', () => {
    render(<BudgetGroups rows={groups} editable lang="en" draft={{}} setDraft={vi.fn()} save={save}
      saveError={{ line: line('dep2', 'type2'), fields: { allocated: 'This field takes numbers only.' } }} />);
    const marked = screen.getAllByLabelText('Allocated amount for Cash Disbursement Voucher')
      .filter((input) => input.getAttribute('aria-invalid') === 'true');
    expect(marked).toHaveLength(1);
    expect(screen.getAllByText('This field takes numbers only.')).toHaveLength(1);
  });

  it('marks nothing when nothing was refused', () => {
    render(<BudgetGroups rows={groups} editable lang="en" draft={{}} setDraft={vi.fn()} save={save} saveError={null} />);
    const marked = screen.getAllByLabelText('Allocated amount for Cash Disbursement Voucher')
      .filter((input) => input.getAttribute('aria-invalid') === 'true');
    expect(marked).toEqual([]);
  });
});
