import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../design-system/components';
import { api, fetchBlobUrl } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { DocumentListItem } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError } from '../../../shared/hooks/useApiError';
import type { ApprovalsUiState } from './approvalsPageState';

/**
 * Bulk approval and the signature it stamps: the batch mutation, checking an active
 * signature exists before confirming, and saving one on the spot when it does not.
 */
export function useBulkApproval(ui: ApprovalsUiState, patch: (part: Partial<ApprovalsUiState>) => void) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();

  const bulk = useMutation({
    mutationFn: async (items: DocumentListItem[]) => {
      const r = await api<{ results: { ok: boolean }[] }>('/documents/bulk-approve', { method: 'POST', body: { items: items.map((d) => ({ id: d.id, version: d.version })) } });
      const ok = r.results.filter((x) => x.ok).length;
      return { ok, failed: r.results.length - ok };
    },
    // A batch where nothing was decided comes back as a refusal: the screen says what to fix, in the
    // reader's language, instead of reporting a count with no reason.
    onError: (e) => toast('error', apiError(e)),
    onSuccess: async ({ ok, failed }) => {
      patch({ selected: new Set() });
      if (ok > 0) toast('success', t('approvals.bulkDone', { count: ok }));
      if (failed > 0) toast('error', t('approvals.bulkFailed', { count: failed }));
      await queryClient.invalidateQueries();
    },
  });

  // Bulk approval stamps the account's active signature on every paper, so there has to be
  // one before the batch is confirmed. /me/signature serves the active signature's image;
  // no image means none is active yet.
  const mySignature = useQuery({
    queryKey: ['my-signature'],
    queryFn: () => fetchBlobUrl('/me/signature'),
    staleTime: 60_000,
    enabled: can('approvals.bulkApprove'),
  });
  const saveSignature = useMutation({
    mutationFn: () => queries.addMySignature({ ...ui.signatureDraft!, activate: true }),
    onError: (e) => toast('error', apiError(e)),
    onSuccess: async () => {
      patch({ signatureDraft: null, promptSignature: false });
      toast('success', t('account.signatureSaved'));
      await queryClient.invalidateQueries({ queryKey: ['my-signature'] });
      await queryClient.invalidateQueries({ queryKey: ['my-signatures'] });
      await queryClient.invalidateQueries({ queryKey: ['document'] });
      patch({ confirmBulk: true });
    },
  });
  const openBulkApprove = async () => {
    patch({ checkingSignature: true });
    try {
      // Re-check rather than trust the cache: the active signature may have been removed
      // or changed since this page loaded.
      const current = await mySignature.refetch();
      if (current.data) patch({ confirmBulk: true });
      else patch({ signatureDraft: null, promptSignature: true });
    } catch (e) {
      toast('error', apiError(e));
    } finally {
      patch({ checkingSignature: false });
    }
  };

  return { bulk, saveSignature, openBulkApprove };
}
