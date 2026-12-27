import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import type { MySignature } from '../../shared/api/types';
import { useApiError } from '../../shared/hooks/useApiError';
import type { SignatureValue } from '../documents/SignaturePad';

interface SignatureCardView {
  draft: SignatureValue | null; label: string; activateOnAdd: boolean;
  confirmDeleteId: string | null; renamingId: string | null; renameLabel: string;
  replacing: MySignature | null;
}
const INITIAL_SIGNATURE_CARD: SignatureCardView = {
  draft: null, label: '', activateOnAdd: true, confirmDeleteId: null,
  renamingId: null, renameLabel: '', replacing: null,
};

export function useSignatureCard() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { state, setter } = useViewModelState(INITIAL_SIGNATURE_CARD);
  const { draft, label, activateOnAdd, confirmDeleteId, renamingId, renameLabel, replacing } = state;
  const setDraft = setter('draft'); const setLabel = setter('label');
  const setActivateOnAdd = setter('activateOnAdd'); const setConfirmDeleteId = setter('confirmDeleteId');
  const setRenamingId = setter('renamingId'); const setRenameLabel = setter('renameLabel');
  const setReplacing = setter('replacing');
  const signatures = useQuery({ queryKey: ['my-signatures'], queryFn: queries.mySignatures });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['my-signatures'] });
    await queryClient.invalidateQueries({ queryKey: ['my-signature'] });
    await queryClient.invalidateQueries({ queryKey: ['my-signature-image'] });
    await queryClient.invalidateQueries({ queryKey: ['document'] });
  };
  const add = useMutation({
    mutationFn: () => replacing
      ? queries.updateMySignature(replacing.id, { signature: draft! })
      : queries.addMySignature({ ...draft!, ...(label.trim() ? { label: label.trim() } : {}), activate: activateOnAdd }),
    onSuccess: async () => {
      setDraft(null); setLabel(''); setReplacing(null);
      toast('success', t('account.signatureSaved')); await refresh();
    },
    onError: (error) => toast('error', apiError(error)),
  });
  const rename = useMutation({
    mutationFn: (id: string) => queries.updateMySignature(id, { label: renameLabel.trim() }),
    onSuccess: async () => { setRenamingId(null); toast('success', t('account.signatureSaved')); await refresh(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const activate = useMutation({
    mutationFn: (id: string) => queries.activateMySignature(id),
    onSuccess: async () => { toast('success', t('account.signatureActivated')); await refresh(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => queries.removeMySignature(id),
    onSuccess: async () => { setConfirmDeleteId(null); toast('success', t('account.signatureRemoved')); await refresh(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const items = [...(signatures.data?.items ?? [])].sort((a, b) => Number(b.isActive) - Number(a.isActive));
  const busy = add.isPending || activate.isPending || remove.isPending || rename.isPending;
  return {
    t, i18n, signatures, items, busy, draft, setDraft, label, setLabel,
    activateOnAdd, setActivateOnAdd, confirmDeleteId, setConfirmDeleteId,
    renamingId, setRenamingId, renameLabel, setRenameLabel, replacing, setReplacing,
    add, rename, activate, remove,
  };
}
