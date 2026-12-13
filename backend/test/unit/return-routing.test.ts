import { describe, expect, it } from 'vitest';
import { returnDocument, relay, type DocumentState } from '../../src/domain/document-state.js';
import type { WorkflowDefinition, WorkflowStep } from '../../src/domain/workflow.js';

const step = (stepNo: number, returnTo: WorkflowStep['returnTo']): WorkflowStep => ({
  stepNo,
  roleCode: 'accountant',
  resolver: 'fixed_role',
  actionKind: 'approve',
  returnTo,
  requiresSignature: false,
});

const workflow = (steps: WorkflowStep[]): WorkflowDefinition => ({ code: 'T', name: 'T', terminalState: 'APPROVED', steps });
const inReview = (currentStep: number): DocumentState => ({ status: 'IN_REVIEW', currentStep, creatorId: 'creator', revision: 1 });

describe('where a return goes', () => {
  it('follows the stage, not the stage number: a first stage can send the paper through the accounts admin', () => {
    const wf = workflow([step(1, 'accounts_admin'), step(2, 'creator')]);
    expect(returnDocument(inReview(1), wf).status).toBe('RETURNED_TO_ADMIN');
  });

  it('follows the stage at a late stage too: a fifth stage can send the paper straight back to the writer', () => {
    const wf = workflow([step(1, 'accounts_admin'), step(2, 'accounts_admin'), step(3, 'accounts_admin'), step(4, 'accounts_admin'), step(5, 'creator')]);
    expect(returnDocument(inReview(5), wf).status).toBe('RETURNED');
  });

  it('hands a relayed return to the writer', () => {
    const relayed = relay({ status: 'RETURNED_TO_ADMIN', currentStep: null, creatorId: 'creator', revision: 1 });
    expect(relayed.status).toBe('RETURNED');
  });
});
