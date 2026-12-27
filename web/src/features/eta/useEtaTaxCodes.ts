import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import type { EtaTaxCode } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';

const BLANK_CODE = { code: 'T1', subtype: 'V009', nameEn: '', nameAr: '', rate: '14', active: true };

type EtaTaxCodeDraft = typeof BLANK_CODE;
interface EtaTaxCodesView { code: EtaTaxCodeDraft; codeError: string }

/** The tax rates for one factory: the list, the draft row being added, and removal. */
export function useEtaTaxCodes(siteId: string) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { state, setter } = useViewModelState<EtaTaxCodesView>(() => ({ code: { ...BLANK_CODE }, codeError: '' }));
  const { code, codeError } = state;
  const setCode = setter('code'); const setCodeError = setter('codeError');

  const taxCodes = useQuery({
    queryKey: ['eta-tax-codes', siteId],
    queryFn: () => api<EtaTaxCode[]>(`/eta/tax-codes?siteId=${siteId}`),
    enabled: can('etaInvoice') && siteId.length > 0,
  });

  const saveCode = useMutation({
    mutationFn: () =>
      api(`/eta/tax-codes?siteId=${siteId}`, {
        method: 'PUT',
        body: {
          code: code.code,
          subtype: code.subtype.trim(),
          nameEn: code.nameEn.trim(),
          nameAr: code.nameAr.trim(),
          rate: Number(code.rate),
          active: code.active,
        },
      }),
    onSuccess: async () => {
      setCodeError('');
      setCode(BLANK_CODE);
      toast('success', t('eta.saved'));
      await queryClient.invalidateQueries({ queryKey: ['eta-tax-codes', siteId] });
    },
    onError: (e) => {
      setCodeError(apiError(e));
      toast('error', apiError(e));
    },
  });

  const removeCode = useMutation({
    mutationFn: (row: EtaTaxCode) => api(`/eta/tax-codes/${encodeURIComponent(row.code)}/${encodeURIComponent(row.subtype)}?siteId=${siteId}`, { method: 'DELETE' }),
    onSuccess: async () => {
      toast('success', t('eta.removed'));
      await queryClient.invalidateQueries({ queryKey: ['eta-tax-codes', siteId] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  return { taxCodes, code, setCode, codeError, saveCode, removeCode };
}
