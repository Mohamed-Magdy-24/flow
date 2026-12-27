import type { PayloadDto } from '../../shared/payload';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { useApiError } from '../../shared/hooks/useApiError';

export function useEtaActions(id: string, receiver: PayloadDto, lines: PayloadDto[], setErrors: (errors: {[key: string]: string}) => void) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['eta-document', id] });
    await queryClient.invalidateQueries({ queryKey: ['eta-attempts', id] });
  };
  const save = useMutation({
    mutationFn: () => api(`/documents/${id}/eta`, {
      method: 'PUT',
      body: {
        receiver: {
          type: receiver.type,
          id: receiver.id.trim(),
          name: receiver.name.trim(),
          address: {
            country: 'EG',
            governate: receiver.address.governate ?? '',
            regionCity: receiver.address.regionCity ?? '',
            street: receiver.address.street ?? '',
            buildingNumber: receiver.address.buildingNumber ?? '',
            postalCode: receiver.address.postalCode || null,
            floor: receiver.address.floor || null,
            room: receiver.address.room || null,
            landmark: receiver.address.landmark || null,
            additionalInformation: receiver.address.additionalInformation || null,
          },
        },
        invoiceDate: receiver.invoiceDate,
        paymentTerms: receiver.paymentTerms.trim() || null,
        lines: lines.map((line) => {
          const [taxCode, taxSubtype] = line.taxKey.split('|');
          return {
            description: line.description.trim(),
            itemType: line.itemType,
            itemCode: line.itemCode.trim(),
            unitType: line.unitType.trim(),
            quantity: line.quantity.trim(),
            unitPrice: line.unitPrice.trim(),
            discountRate: line.discountRate.trim() || null,
            taxCode,
            taxSubtype: taxSubtype ?? '',
          };
        }),
      },
    }),
    onSuccess: async () => {
          setErrors({});
          toast('success', t('eta.saved'));
          await invalidate();
    },
    onError: (error) => {
          setErrors({});
          toast('error', apiError(error));
    },
  });
  const generate = useMutation({
    mutationFn: () => api<{ total: string; canonicalHash: string }>(`/documents/${id}/eta/generate`, { method: 'POST' }),
    onSuccess: async (result) => {
          toast('success', t('eta.generated', { total: result.total }));
          await invalidate();
    },
    onError: (error) => toast('error', apiError(error)),
  });
  const sign = useMutation({
    mutationFn: () => api<{ status: string }>(`/documents/${id}/eta/sign`, { method: 'POST' }),
    onSuccess: async () => { toast('success', t('eta.signed')); await invalidate(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const submit = useMutation({
    mutationFn: () => api<{ outcome: string; httpStatus: number; etaUuid: string | null; errorCode: string | null }>(`/documents/${id}/eta/submit`, { method: 'POST' }),
    onSuccess: async (result) => {
          toast(result.outcome === 'accepted' ? 'success' : 'error',
            result.outcome === 'accepted'
              ? t('eta.accepted', { uuid: result.etaUuid ?? '' })
              : t('eta.notAccepted', { code: result.errorCode ?? result.httpStatus }));
          await invalidate();
    },
    onError: (error) => toast('error', apiError(error)),
  });
  return { save, generate, sign, submit };
}
