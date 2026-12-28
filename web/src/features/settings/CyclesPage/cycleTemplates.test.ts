import { describe, expect, it } from 'vitest';
import { availableCycleTemplates, CYCLE_TEMPLATES } from './cycleTemplates';

const ALL_ROLES = [
  'dept_manager', 'finance_manager', 'accountant', 'accounts_supervisor',
  'purchasing_officer', 'purchasing_manager', 'cfo', 'gm',
];

describe('availableCycleTemplates', () => {
  it('offers every template when the catalogue holds every named role', () => {
    expect(availableCycleTemplates(ALL_ROLES).map((t) => t.id)).toEqual(
      CYCLE_TEMPLATES.map((t) => t.id),
    );
  });

  it('hides a template whose stage role is missing', () => {
    const withoutPurchasing = ALL_ROLES.filter((r) => !r.startsWith('purchasing'));
    expect(availableCycleTemplates(withoutPurchasing).map((t) => t.id)).not.toContain('purchase');
  });

  it('hides a template whose threshold approver is missing', () => {
    const withoutCfo = ALL_ROLES.filter((r) => r !== 'cfo');
    const ids = availableCycleTemplates(withoutCfo).map((t) => t.id);
    expect(ids).not.toContain('payment');
    expect(ids).not.toContain('executive');
    expect(ids).toContain('simple');
  });

  it('offers nothing for an empty catalogue', () => {
    expect(availableCycleTemplates([])).toEqual([]);
  });
});
