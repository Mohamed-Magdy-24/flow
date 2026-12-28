import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { DocumentStatus, type DocumentDetail } from '../../../shared/api/types';
import { applyOptimistic, optimisticDocument, rollbackOptimistic } from './optimisticDocument';

const doc = {
  id: 'd1', status: DocumentStatus.InReview, currentStep: 2, stepTotal: 4, version: 7,
  returnedComment: null, quorum: { required: 3, approved: 1 },
  actions: {
    approve: true, receive: true, return: true, relay: false, edit: false, submit: false,
    withdraw: false, purchase: false, pay: false, cancel: true,
  },
} as unknown as DocumentDetail;

describe('optimistic document actions (#27)', () => {
  it('approve clears the decision buttons and counts a quorum vote without guessing the stage', () => {
    const next = optimisticDocument(doc, 'approve');
    expect(next.actions.approve).toBe(false);
    expect(next.actions.return).toBe(false);
    expect(next.quorum).toEqual({ required: 3, approved: 2 });
    expect(next.status).toBe(DocumentStatus.InReview);
    expect(next.currentStep).toBe(2);
  });

  it('names only deterministic statuses', () => {
    expect(optimisticDocument(doc, 'return', { comment: 'Fix it', to: 'creator' }))
      .toMatchObject({ status: DocumentStatus.Returned, currentStep: null, returnedComment: 'Fix it' });
    expect(optimisticDocument(doc, 'return', { comment: 'Fix it' }).status).toBe(DocumentStatus.InReview);
    expect(optimisticDocument(doc, 'cancel').status).toBe(DocumentStatus.Cancelled);
    expect(optimisticDocument(doc, 'pay').status).toBe(DocumentStatus.Paid);
    expect(optimisticDocument(doc, 'receive').actions).toMatchObject({ receive: false, approve: true });
  });

  it('patches detail and inbox lists, and rollback restores both exactly', async () => {
    const queryClient = new QueryClient();
    const inbox = { items: [{ id: 'd1' }, { id: 'd2' }], total: 2 };
    queryClient.setQueryData(['document', 'd1'], doc);
    queryClient.setQueryData(['inbox', 'page=1'], inbox);
    const snapshot = await applyOptimistic(queryClient, 'd1', 'approve');
    expect(queryClient.getQueryData<DocumentDetail>(['document', 'd1'])?.actions.approve).toBe(false);
    expect(queryClient.getQueryData(['inbox', 'page=1'])).toEqual({ items: [{ id: 'd2' }], total: 1 });
    rollbackOptimistic(queryClient, 'd1', snapshot);
    expect(queryClient.getQueryData(['document', 'd1'])).toEqual(doc);
    expect(queryClient.getQueryData(['inbox', 'page=1'])).toEqual(inbox);
  });
});
