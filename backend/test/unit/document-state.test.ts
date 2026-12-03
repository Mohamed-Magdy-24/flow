import { describe, expect, it } from 'vitest';
import * as state from '../../src/domain/document-state.js';
import { FULL_9, PR_2 } from '../../src/domain/workflow.js';
import { AppError } from '../../src/shared/errors.js';

const base = { creatorId: 'u1', revision: 1 } as const;
const inReview = (currentStep: number, rev = 1): state.DocumentState => ({ ...base, revision: rev, status: 'IN_REVIEW', currentStep });
const code = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    return (e as AppError).code;
  }
  return 'none';
};

describe('document state machine', () => {
  it('submit starts at step 1 and keeps the revision for a first submit', () => {
    const t = state.submit({ ...base, status: 'DRAFT', currentStep: null }, FULL_9, 'u1');
    expect(t).toMatchObject({ status: 'IN_REVIEW', currentStep: 1, revision: 1 });
  });

  it('resubmit after a return bumps the revision and restarts at step 1', () => {
    const t = state.submit({ ...base, status: 'RETURNED', currentStep: null }, FULL_9, 'u1');
    expect(t).toMatchObject({ currentStep: 1, revision: 2 });
  });

  it('only the creator can submit or withdraw', () => {
    expect(code(() => state.submit({ ...base, status: 'DRAFT', currentStep: null }, FULL_9, 'u2'))).toBe('forbidden');
    expect(code(() => state.withdraw({ ...base, status: 'DRAFT', currentStep: null }, 'u2'))).toBe('forbidden');
  });

  it('cannot submit or withdraw once in review', () => {
    expect(code(() => state.submit(inReview(1), FULL_9, 'u1'))).toBe('conflict');
    expect(code(() => state.withdraw(inReview(1), 'u1'))).toBe('conflict');
  });

  it('approve advances one step at a time through all nine stages then APPROVED', () => {
    let s = inReview(1);
    for (let i = 1; i < 9; i++) {
      const t = state.approve(s, FULL_9);
      expect(t.currentStep).toBe(i + 1);
      s = inReview(t.currentStep!);
    }
    expect(state.approve(s, FULL_9)).toMatchObject({ status: 'APPROVED', currentStep: null });
  });

  it('PR_2 ends at purchasing after step 2', () => {
    expect(state.approve(inReview(2), PR_2)).toMatchObject({ status: 'AT_PURCHASING', currentStep: null });
  });

  it('returns from steps 1 to 3 go to the creator and 4 to 9 go to Accounts Admin', () => {
    for (const step of [1, 2, 3]) expect(state.returnDocument(inReview(step), FULL_9).status).toBe('RETURNED');
    for (const step of [4, 5, 6, 7, 8, 9]) expect(state.returnDocument(inReview(step), FULL_9).status).toBe('RETURNED_TO_ADMIN');
  });

  it('every state outside review rejects approve and return', () => {
    for (const status of ['DRAFT', 'RETURNED', 'RETURNED_TO_ADMIN', 'APPROVED', 'CANCELLED', 'AT_PURCHASING'] as const) {
      const s = { ...base, status, currentStep: null };
      expect(code(() => state.approve(s, FULL_9))).toBe('conflict');
      expect(code(() => state.returnDocument(s, FULL_9))).toBe('conflict');
    }
  });

  it('relay only applies to documents waiting for Accounts Admin', () => {
    expect(state.relay({ ...base, status: 'RETURNED_TO_ADMIN', currentStep: null }).status).toBe('RETURNED');
    expect(code(() => state.relay(inReview(1)))).toBe('conflict');
  });

  it('return comments must be between 10 and 2000 characters after trimming', () => {
    expect(code(() => state.validateReturnComment('   short   '))).toBe('validation_failed');
    expect(code(() => state.validateReturnComment('x'.repeat(2001)))).toBe('validation_failed');
    expect(state.validateReturnComment('  long enough comment  ')).toBe('long enough comment');
  });
});
