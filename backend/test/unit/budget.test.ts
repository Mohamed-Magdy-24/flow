import { describe, expect, it } from 'vitest';
import { chargeRefusal, figures, fits, isLimit, money } from '../../src/domain/budget.js';

describe('budget figures', () => {
  it('derives the four figures from the papers, so they can never disagree', () => {
    const f = figures(100, 40, 70);
    expect(f).toEqual({ allocated: 100, spent: 40, consumed: 30, remaining: 30 });
    expect(f.allocated).toBe(money(f.spent + f.consumed + f.remaining));
  });

  it('reads a line with nothing set aside as no limit at all', () => {
    expect(isLimit(0)).toBe(false);
    expect(isLimit(0.001)).toBe(false);
    expect(isLimit(1)).toBe(true);
    expect(fits(0, 50_000, 50_000)).toBe(true);
  });

  it('lets a paper through that fits exactly, and refuses the one after it', () => {
    expect(fits(100, 60, 40)).toBe(true);
    expect(fits(100, 60, 40.01)).toBe(false);
    expect(fits(100, 0, 100.004)).toBe(true);
  });

  it('refuses an amount it cannot compare with the line, whatever the numbers say', () => {
    expect(chargeRefusal({ allocated: 100, committed: 0, amount: 10, currency: 'EGP', paperCurrency: 'USD' })).toBe('budget_currency');
    expect(chargeRefusal({ allocated: 100, committed: 0, amount: 10, currency: 'egp', paperCurrency: 'EGP' })).toBeNull();
    expect(chargeRefusal({ allocated: 100, committed: 0, amount: 10, currency: 'EGP', paperCurrency: null })).toBeNull();
    expect(chargeRefusal({ allocated: 100, committed: 0, amount: 500, currency: 'EGP', paperCurrency: null })).toBe('over_budget');
  });
});
