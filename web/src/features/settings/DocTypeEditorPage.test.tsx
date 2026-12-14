import { describe, expect, it } from 'vitest';
import { keyFromLabel } from './DocTypeEditorPage';

/**
 * The rule that stood between a person and Save.
 *
 * A field key must be camelCase with a lowercase first letter, and the page used to say so only in the
 * submit handler that its own disabled button gates. Typing "Delivery date" therefore killed the button
 * with nothing marked invalid. The key is now derived from the label, so the common path never meets the
 * rule, and these are the cases that used to fail silently.
 */
describe('keyFromLabel', () => {
  it('turns the words a person types into a key the field accepts', () => {
    expect(keyFromLabel('Delivery date')).toBe('deliveryDate');
    expect(keyFromLabel('Invoice number')).toBe('invoiceNumber');
    expect(keyFromLabel('  Payee  ')).toBe('payee');
    expect(keyFromLabel('Amount (EGP)')).toBe('amountEgp');
  });

  it('never produces a key the rule would reject', () => {
    for (const label of ['Delivery date', '1st approver', 'REF-2026', 'إجمالي المبلغ']) {
      expect(keyFromLabel(label)).toMatch(/^[a-z][a-zA-Z0-9]*$|^$/);
    }
  });

  it('gives an Arabic-only label a Latin first letter instead of refusing it', () => {
    expect(keyFromLabel('إجمالي المبلغ')).toMatch(/^[a-z]/);
    expect(keyFromLabel('تاريخ التسليم')).toMatch(/^[a-z]/);
  });

  it('returns nothing when there is nothing to derive from', () => {
    expect(keyFromLabel('')).toBe('');
    expect(keyFromLabel('   ')).toBe('');
  });
});
