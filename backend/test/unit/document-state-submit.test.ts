import { describe, expect, it } from 'vitest';
import { DocumentStatus, submit } from '../../src/domain/document-state.js';
import type { WorkflowDefinition } from '../../src/domain/workflow.js';

const workflow = {
  id: 'w1',
  code: 'CDV',
  name: 'Cash voucher',
  terminalState: DocumentStatus.Approved,
  steps: [
    { stepNo: 1, roleCode: 'dept_manager', resolver: 'fixed_role', actionKind: 'approve' },
    { stepNo: 2, roleCode: 'cfo', resolver: 'fixed_role', actionKind: 'approve' },
  ],
} as unknown as WorkflowDefinition;

const draft = { status: DocumentStatus.Draft, currentStep: null, creatorId: 'u1', revision: 1 } as const;

/**
 * A role whose own papers pass the chain (the administrator, the CEO, the GM, the CFO) submits into
 * the terminal state, with a handover that says the chain was passed rather than approved by a stage
 * nobody decided.
 */
describe('submitting a paper', () => {
  it('walks to the first stage for an ordinary writer', () => {
    const t = submit(draft, workflow, 'u1');
    expect(t).toEqual({ status: DocumentStatus.InReview, currentStep: 1, revision: 1, handoverKind: 'submit', fromStep: null });
  });

  it('arrives approved for a top role, with no stage and its own handover kind', () => {
    const t = submit(draft, workflow, 'u1', { skipApproval: true });
    expect(t).toEqual({ status: DocumentStatus.Approved, currentStep: null, revision: 1, handoverKind: 'self_approve', fromStep: null });
  });

  it('bumps the revision when a returned paper is sent again, with or without the chain', () => {
    const returned = { ...draft, status: DocumentStatus.Returned, revision: 3 } as const;
    expect(submit(returned, workflow, 'u1').revision).toBe(4);
    expect(submit(returned, workflow, 'u1', { skipApproval: true }).revision).toBe(4);
  });

  it('refuses a submit by anyone but the writer, whichever route it would take', () => {
    expect(() => submit(draft, workflow, 'someone-else', { skipApproval: true })).toThrow();
  });

  it('lets a top role submit on a cycle with no stages, and refuses that for anyone else', () => {
    const empty = { ...workflow, steps: [] } as unknown as WorkflowDefinition;
    expect(submit(draft, empty, 'u1', { skipApproval: true }).status).toBe(DocumentStatus.Approved);
    expect(() => submit(draft, empty, 'u1')).toThrow();
  });
});
