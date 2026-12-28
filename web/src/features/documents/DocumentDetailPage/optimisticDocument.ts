import type { QueryClient } from '@tanstack/react-query';
import { DocumentStatus, type DocumentDetail } from '../../../shared/api/types';

/**
 * Optimistic document actions (#27): what the paper may show the moment a
 * decision is sent, before the server answers. Only what the action itself
 * guarantees is patched — the decision buttons go, a quorum vote counts,
 * and a status is named only where the transition is deterministic
 * (return/cancel/pay/purchase/relay/withdraw/submit). Approve never
 * guesses the next stage or the terminal state: a branch may skip stages
 * and the last stage may end at purchasing, so the stage stays until the
 * server's copy replaces this one. The caller keeps the previous detail
 * and restores it whole on failure; the server remains the truth.
 */
export function optimisticDocument(
  doc: DocumentDetail,
  action: string,
  body?: { [key: string]: unknown },
): DocumentDetail {
  const actions = {
    ...doc.actions,
    approve: false, receive: false, return: false, relay: false,
    purchase: false, pay: false, cancel: false, submit: false, withdraw: false, edit: false,
  };
  switch (action) {
    case 'approve': {
      const quorum = doc.quorum && doc.quorum.approved + 1 < doc.quorum.required
        ? { ...doc.quorum, approved: doc.quorum.approved + 1 }
        : doc.quorum;
      return { ...doc, actions, quorum };
    }
    case 'receive':
      return { ...doc, actions: { ...doc.actions, receive: false } };
    case 'return': {
      const to = body?.to;
      return {
        ...doc, actions,
        ...(to === 'creator' || to === 'accounts_admin'
          ? { status: to === 'creator' ? DocumentStatus.Returned : DocumentStatus.ReturnedToAdmin, currentStep: null }
          : {}),
        returnedComment: typeof body?.comment === 'string' ? body.comment : doc.returnedComment,
      };
    }
    case 'submit':
      return { ...doc, actions, status: DocumentStatus.InReview, currentStep: doc.currentStep ?? 1 };
    case 'relay':
      return { ...doc, actions, status: DocumentStatus.Returned, currentStep: null };
    case 'purchase':
      return { ...doc, actions, status: DocumentStatus.Approved, currentStep: null };
    case 'pay':
      return { ...doc, actions, status: DocumentStatus.Paid, currentStep: null };
    case 'cancel':
    case 'withdraw':
      return { ...doc, actions, status: DocumentStatus.Cancelled, currentStep: null };
    default:
      return doc;
  }
}

/** Actions after which the paper leaves the reader's inbox/pipeline lists. */
export const LEAVES_INBOX = new Set(['approve', 'return', 'relay', 'purchase', 'pay', 'cancel', 'withdraw']);

export interface OptimisticSnapshot {
  detail: DocumentDetail | undefined;
  lists: [readonly unknown[], unknown][];
}

const LIST_KEYS = ['inbox', 'pipeline', 'approvals-relay'];
type ListData = { items: { id: string }[]; total?: number };

/**
 * Patches the detail cache and drops the paper from inbox/pipeline lists,
 * returning everything needed to put it back exactly as it was. Refetches
 * of those keys are cancelled first so a slow read cannot land on top of
 * the optimistic copy and resurrect the buttons.
 */
export async function applyOptimistic(
  queryClient: QueryClient, id: string, action: string, body?: { [key: string]: unknown },
): Promise<OptimisticSnapshot> {
  await queryClient.cancelQueries({ queryKey: ['document', id] });
  const detail = queryClient.getQueryData<DocumentDetail>(['document', id]);
  if (detail) queryClient.setQueryData(['document', id], optimisticDocument(detail, action, body));
  const lists: OptimisticSnapshot['lists'] = [];
  if (LEAVES_INBOX.has(action)) {
    for (const key of LIST_KEYS) {
      await queryClient.cancelQueries({ queryKey: [key] });
      for (const [queryKey, data] of queryClient.getQueriesData<ListData>({ queryKey: [key] })) {
        if (!data?.items?.some((item) => item.id === id)) continue;
        lists.push([queryKey, data]);
        queryClient.setQueryData(queryKey, {
          ...data,
          items: data.items.filter((item) => item.id !== id),
          ...(typeof data.total === 'number' ? { total: Math.max(0, data.total - 1) } : {}),
        });
      }
    }
  }
  return { detail, lists };
}

/** Puts the detail and every touched list back exactly as they were. */
export function rollbackOptimistic(queryClient: QueryClient, id: string, snapshot: OptimisticSnapshot | undefined): void {
  if (!snapshot) return;
  if (snapshot.detail) queryClient.setQueryData(['document', id], snapshot.detail);
  for (const [queryKey, data] of snapshot.lists) queryClient.setQueryData(queryKey, data);
}
