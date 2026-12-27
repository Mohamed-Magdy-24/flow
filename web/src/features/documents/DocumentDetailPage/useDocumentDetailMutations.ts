import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { DocumentDetail } from '../../../shared/api/types';
import type { Dialogs } from './Dialogs';
import type { SignatureValue } from '../SignaturePad';
import { useApiError } from '../../../shared/hooks/useApiError';
import { useToast } from '../../../design-system/components';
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
  const run = useMutation({
    mutationFn: ({ action, body }: { action: string; body?: {[key: string]: unknown} }) => api(`/documents/${input.id}/${action}`, { method: 'POST', body: { version: input.doc!.version, ...body } }),
    onSuccess: async () => { input.patch({ dialog: null, text: '', refText: '', signature: null }); toast('success', t('actions.done')); await queryClient.invalidateQueries(); },
    onError: async (error) => { toast('error', apiError(error)); if (error instanceof ApiError && error.code === 'conflict') await queryClient.invalidateQueries({ queryKey: ['document', input.id] }); },
  });
  const approve = useMutation({
    mutationFn: async () => {
      if (input.signature && !input.doc!.signatureOnFile) await queries.addMySignature({ ...input.signature, activate: true });
      return api(`/documents/${input.id}/approve`, { method: 'POST', body: { version: input.doc!.version } });
    },
    onSuccess: async () => { input.patch({ dialog: null, signature: null }); toast('success', t('actions.done')); await queryClient.invalidateQueries(); },
    onError: async (error) => { toast('error', apiError(error)); if (error instanceof ApiError && error.code === 'conflict') await queryClient.invalidateQueries({ queryKey: ['document', input.id] }); },
  });
  const forward = useMutation({
    mutationFn: () => api(`/documents/${input.id}/forward`, { method: 'POST', body: { userId: input.person } }),
    onSuccess: () => { input.patch({ dialog: null, person: '' }); toast('success', t('granular.forwarded')); },
    onError: (error) => toast('error', apiError(error)),
  });
  const reassign = useMutation({
    mutationFn: () => api(`/documents/${input.id}/reassign`, { method: 'POST', body: { version: input.doc!.version, userId: input.person } }),
    onSuccess: async () => { input.patch({ dialog: null, person: '' }); toast('success', t('granular.reassigned')); await queryClient.invalidateQueries(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const remove = useMutation({
    mutationFn: () => api(`/documents/${input.id}?version=${input.doc!.version}`, { method: 'DELETE' }),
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
    mutationFn: () => api<DocumentDetail>(`/documents/${input.id}/break-glass`, { method: 'POST', body: { reason: input.glassReason.trim() } }),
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
