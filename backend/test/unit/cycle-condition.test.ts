import { describe, expect, it } from 'vitest';
import { evaluateCondition } from '../../src/domain/cycle-condition.js';

const paper = { amount: '5000.00', payload: { section: 'Maintenance', note: 'Urgent repair' } };

describe('a branch condition on a node', () => {
  it('reads the amount with the chosen operator', () => {
    expect(evaluateCondition({ field: 'amount', op: 'gt', value: '1000' }, paper)).toBe(true);
    expect(evaluateCondition({ field: 'amount', op: 'gt', value: '9000' }, paper)).toBe(false);
    expect(evaluateCondition({ field: 'amount', op: 'lte', value: '5000' }, paper)).toBe(true);
  });

  it('reads a field of the paper itself', () => {
    expect(evaluateCondition({ field: 'section', op: 'eq', value: 'maintenance' }, paper)).toBe(true);
    expect(evaluateCondition({ field: 'note', op: 'contains', value: 'urgent' }, paper)).toBe(true);
    expect(evaluateCondition({ field: 'section', op: 'neq', value: 'Maintenance' }, paper)).toBe(false);
  });

  it('treats a condition it cannot read as false, never as a pass', () => {
    expect(evaluateCondition({ field: 'amount', op: 'gt', value: 'not a number' }, paper)).toBe(false);
    expect(evaluateCondition({ field: 'missing', op: 'gt', value: '1' }, paper)).toBe(false);
  });

  it('passes when a node has no condition at all', () => {
    expect(evaluateCondition(null, paper)).toBe(true);
  });
});

describe('a condition it cannot read', () => {
  it('is false on every operator, including neq and contains', () => {
    expect(evaluateCondition({ field: 'missing', op: 'neq', value: 'x' }, paper)).toBe(false);
    expect(evaluateCondition({ field: 'missing', op: 'contains', value: 'x' }, paper)).toBe(false);
    expect(evaluateCondition({ field: 'amount', op: 'neq', value: '1' }, { amount: null, payload: {} })).toBe(false);
    expect(evaluateCondition({ field: 'amount', op: 'lt', value: '1' }, { amount: '', payload: {} })).toBe(false);
    expect(evaluateCondition({ field: 'section', op: 'eq', value: '' }, paper)).toBe(false);
    expect(evaluateCondition({ field: 'section', op: 'contains', value: '' }, paper)).toBe(false);
  });

  it('compares numbers as numbers when both sides are numeric', () => {
    expect(evaluateCondition({ field: 'amount', op: 'eq', value: '5000' }, paper)).toBe(true);
    expect(evaluateCondition({ field: 'amount', op: 'neq', value: '5000.00' }, paper)).toBe(false);
  });
});
