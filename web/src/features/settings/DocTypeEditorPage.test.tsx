import { describe, expect, it } from 'vitest';
import { keyFromLabel, uniqueKey } from './DocTypeEditorPage';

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

  it('transliterates an Arabic-only label into a key of its own, not one letter', () => {
    // One letter per word would make every Arabic date field collide on the same key, and the duplicate
    // rule would then kill Save with the same silence in a new place.
    const delivery = keyFromLabel('تاريخ التسليم');
    const total = keyFromLabel('إجمالي المبلغ');
    expect(delivery).toMatch(/^[a-z][a-zA-Z0-9]*$/);
    expect(total).toMatch(/^[a-z][a-zA-Z0-9]*$/);
    expect(delivery).not.toBe(total);
    expect(delivery.length).toBeGreaterThan(4);
  });

  it('makes a repeated key unique instead of leaving the form unsavable', () => {
    expect(uniqueKey('deliveryDate', [])).toBe('deliveryDate');
    expect(uniqueKey('deliveryDate', ['deliveryDate'])).toBe('deliveryDate2');
    expect(uniqueKey('deliveryDate', ['deliveryDate', 'deliveryDate2'])).toBe('deliveryDate3');
  });

  it('returns nothing when there is nothing to derive from', () => {
    expect(keyFromLabel('')).toBe('');
    expect(keyFromLabel('   ')).toBe('');
  });
});
