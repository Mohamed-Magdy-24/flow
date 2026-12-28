import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { DocumentDetail } from '../../../shared/api/types';
import type { Dialogs } from './Dialogs';
import type { SignatureValue } from '../SignaturePad';
import { useApiError } from '../../../shared/hooks/useApiError';
import { useToast } from '../../../design-system/components';
import { applyOptimistic, rollbackOptimistic, type OptimisticSnapshot } from './optimisticDocument';
export interface DocumentDetailUiState {
  person: string; glassReason: string; tab: string; dialog: Dialogs;
  text: string; refText: string; signature: SignatureValue | null; connectionId: string;
}

type Inputs = {
  id: string; doc?: DocumentDetail; signature: SignatureValue | null; person: string; connectionId: string; glassReason: string;
  patch: (part: Partial<DocumentDetailUiState>) => void;
};

function useWorkflowMutations(input: Inputs) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const apiError = useApiError();
  const send = useMutation({
    mutationFn: () => queries.sendThroughConnection(input.id, input.connectionId),
    onSuccess: async () => { input.patch({ dialog: null, connectionId: '' }); toast('success', t('integrations.sent')); await queryClient.invalidateQueries({ queryKey: ['document', input.id] }); },
    onError: (error) => toast('error', apiError(error)),
  });
  // One idempotency key per decision (action + version): a retry of the
  // same decision replays on the server instead of deciding twice, the
  // same discipline the mobile actions already keep. Cleared on success,
  // so the next stage's decision gets a fresh key.
  const actionKeys = useRef(new Map<string, string>());
  const keyFor = (action: string) => {
    const slot = `${action}@${input.doc!.version}`;
    if (!actionKeys.current.has(slot)) actionKeys.current.set(slot, crypto.randomUUID());
    return actionKeys.current.get(slot)!;
  };
  // Optimistic (#27): the paper and the inbox lists move at once, the
  // dialog closes, and a failure restores the exact previous caches
  // before the server's copy is re-read. Text typed into the dialog is
  // only cleared on success, so a refused return keeps its comment.
  const optimistic = {
    onMutate: async ({ action, body }: { action: string; body?: {[key: string]: unknown} }): Promise<OptimisticSnapshot> => {
      input.patch({ dialog: null });
      return applyOptimistic(queryClient, input.id, action, body);
    },
    onError: async (error: unknown, _vars: unknown, snapshot: OptimisticSnapshot | undefined) => {
      rollbackOptimistic(queryClient, input.id, snapshot);
      toast('error', apiError(error));
      if (error instanceof ApiError && error.code === 'conflict') await queryClient.invalidateQueries({ queryKey: ['document', input.id] });
    },
    onSettled: async () => { await queryClient.invalidateQueries(); },
  };
  const run = useMutation({
    mutationFn: ({ action, body }: { action: string; body?: {[key: string]: unknown} }) =>
      queries.documentAction(input.id, action, { version: input.doc!.version, ...body }, keyFor(action)),
    ...optimistic,
    onSuccess: (_data, { action }) => { actionKeys.current.delete(`${action}@${input.doc!.version}`); input.patch({ text: '', refText: '', signature: null }); toast('success', t('actions.done')); },
  });
  const approve = useMutation({
    mutationFn: async () => {
      if (input.signature && !input.doc!.signatureOnFile) await queries.addMySignature({ ...input.signature, activate: true });
      return queries.approveDocument(input.id, input.doc!.version, keyFor('approve'));
    },
    onMutate: () => optimistic.onMutate({ action: 'approve' }),
    onError: optimistic.onError,
    onSettled: optimistic.onSettled,
    onSuccess: () => { actionKeys.current.delete(`approve@${input.doc!.version}`); input.patch({ signature: null }); toast('success', t('actions.done')); },
  });
  const forward = useMutation({
    mutationFn: () => queries.forwardDocument(input.id, input.person),
    onSuccess: () => { input.patch({ dialog: null, person: '' }); toast('success', t('granular.forwarded')); },
    onError: (error) => toast('error', apiError(error)),
  });
  const reassign = useMutation({
    mutationFn: () => queries.reassignDocument(input.id, input.doc!.version, input.person),
    onSuccess: async () => { input.patch({ dialog: null, person: '' }); toast('success', t('granular.reassigned')); await queryClient.invalidateQueries(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const remove = useMutation({
    mutationFn: () => queries.deleteDocument(input.id, input.doc!.version),
    onSuccess: async () => { toast('success', t('granular.deleted')); await queryClient.invalidateQueries(); navigate('/documents'); },
    onError: (error) => toast('error', apiError(error)),
  });
  return { send, run, approve, forward, reassign, remove };
}

function useArchiveMutations(input: Inputs) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const toast = useToast();
  const apiError = useApiError();
  const glass = useMutation({
    mutationFn: () => queries.breakGlass(input.id, input.glassReason.trim()),
    onSuccess: (document) => { queryClient.setQueryData(['document', input.id], document); input.patch({ glassReason: '' }); toast('success', t('granular.glassOpened')); },
    onError: (error) => toast('error', apiError(error)),
  });
  const archiveNow = useMutation({
    mutationFn: () => queries.archiveFileNow(input.id),
    onSuccess: async (result) => {
      toast('success', t(result.filed ? 'archive.filedNow' : 'archive.alreadyFiled'));
      await queryClient.invalidateQueries({ queryKey: ['archive'] });
      await queryClient.invalidateQueries({ queryKey: ['archive-by-document', input.id] });
    },
    onError: (error) => toast('error', apiError(error)),
  });
  return { glass, archiveNow };
}

export function useDocumentDetailMutations(input: Inputs) {
  return { ...useWorkflowMutations(input), ...useArchiveMutations(input) };
}
