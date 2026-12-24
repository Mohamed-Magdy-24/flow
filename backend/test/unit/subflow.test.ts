import { describe, expect, it } from 'vitest';
import {
  MAX_SUBFLOW_DEPTH,
  subflowCycle,
  subflowDepthAllowed,
  subflowOutcome,
  subflowTypeCode,
} from '../../src/domain/subflow.js';

describe('a subflow node invoking another paper type', () => {
  it('reads the invoked type from the node config and nothing else', () => {
    expect(subflowTypeCode({ subflowTypeCode: 'CDV' })).toBe('CDV');
    expect(subflowTypeCode({ subflowTypeCode: ' CDV ' })).toBe('CDV');
    expect(subflowTypeCode({})).toBeNull();
    expect(subflowTypeCode(null)).toBeNull();
    expect(subflowTypeCode({ subflowTypeCode: 'cdv' })).toBeNull();
    expect(subflowTypeCode({ subflowTypeCode: 'CDV; DROP' })).toBeNull();
    expect(subflowTypeCode({ subflowTypeCode: 42 })).toBeNull();
  });

  it('routes completion down the true side and rejection or cancellation down the false side', () => {
    expect(subflowOutcome('APPROVED')).toBe('true');
    expect(subflowOutcome('AT_PURCHASING')).toBe('true');
    expect(subflowOutcome('PAID')).toBe('true');
    expect(subflowOutcome('RETURNED')).toBe('false');
    expect(subflowOutcome('RETURNED_TO_ADMIN')).toBe('false');
    expect(subflowOutcome('CANCELLED')).toBe('false');
    // Still moving: the waiting paper has no side to take yet.
    expect(subflowOutcome('DRAFT')).toBeNull();
    expect(subflowOutcome('IN_REVIEW')).toBeNull();
  });

  it('refuses a type that invokes itself, directly or through others', () => {
    expect(subflowCycle(new Map([['CDV', ['CDV']]]))).toEqual(['CDV', 'CDV']);
    expect(
      subflowCycle(
        new Map([
          ['PR', ['CDV']],
          ['CDV', ['PO']],
          ['PO', ['PR']],
        ]),
      ),
    ).toEqual(['PR', 'CDV', 'PO', 'PR']);
  });

  it('accepts a tree of invocations, including one type invoked from several cycles', () => {
    expect(
      subflowCycle(
        new Map([
          ['PR', ['CDV', 'PO']],
          ['GRN', ['CDV']],
          ['CDV', []],
          ['PO', ['CDV']],
        ]),
      ),
    ).toBeNull();
    expect(subflowCycle(new Map())).toBeNull();
  });

  it('bounds nesting depth', () => {
    expect(subflowDepthAllowed(0)).toBe(true);
    expect(subflowDepthAllowed(MAX_SUBFLOW_DEPTH - 1)).toBe(true);
    expect(subflowDepthAllowed(MAX_SUBFLOW_DEPTH)).toBe(false);
    expect(subflowDepthAllowed(MAX_SUBFLOW_DEPTH + 3)).toBe(false);
  });
});
