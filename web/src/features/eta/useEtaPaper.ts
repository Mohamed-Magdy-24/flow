import { useEffect } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { api } from '../../shared/api/client';
import type { EtaInvoiceState, EtaProfile, EtaSubmission, EtaTaxCode } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import type { LineDraft } from './EtaPaperPage/LineDraft';
import { EMPTY_LINE } from './EtaPaperPage/EmptyLine';
import { addressFields } from './EtaPaperPage/AddressFields';

interface EtaReceiverDraft {
  type: 'B' | 'P' | 'F'; id: string; name: string; address: { [key: string]: string };
  invoiceDate: string; paymentTerms: string;
}
interface EtaPaperView { receiver: EtaReceiverDraft; lines: LineDraft[]; errors: { [key: string]: string } }

export function useEtaPaperData() {
  const { id = '' } = useParams();
  const { can } = useAuth();
  const state = useQuery({ queryKey: ['eta-document', id], queryFn: () => api<EtaInvoiceState>(`/documents/${id}/eta`) });
  const codes = useQuery({
    queryKey: ['eta-tax-codes', state.data?.paper.siteId],
    queryFn: () => api<EtaTaxCode[]>(`/eta/tax-codes?siteId=${state.data?.paper.siteId}`),
    enabled: Boolean(state.data?.paper.siteId),
  });
  const bridge = useQuery({
    queryKey: ['eta-bridge'],
    queryFn: () => api<{ configured: boolean }>('/eta/bridge'),
    enabled: can('etaSubmit'),
  });
  const profile = useQuery({
    queryKey: ['eta-profile', state.data?.paper.siteId],
    queryFn: () => api<EtaProfile>(`/eta/profile?siteId=${state.data?.paper.siteId}`),
    enabled: Boolean(state.data?.paper.siteId) && can('etaSubmit'),
  });
  const attempts = useQuery({
    queryKey: ['eta-attempts', id],
    queryFn: () => api<EtaSubmission[]>(`/documents/${id}/eta/attempts`),
    enabled: can('etaInvoice'),
  });
  const { state: view, setter } = useViewModelState<EtaPaperView>(() => ({
    receiver: { type: 'B', id: '', name: '', address: {}, invoiceDate: '', paymentTerms: '' },
    lines: [{ ...EMPTY_LINE }], errors: {},
  }));
  const { receiver, lines, errors } = view;
  const setReceiver = setter('receiver'); const setLines = setter('lines'); const setErrors = setter('errors');
  useEffect(() => {
    const data = state.data;
    if (!data) return;
    if (data.receiver) {
      setReceiver({
        type: data.receiver.receiverType,
        id: data.receiver.receiverId,
        name: data.receiver.receiverName,
        address: Object.fromEntries(addressFields.map((field) =>
          [field, (data.receiver as unknown as { [field: string]: string | null })[field] ?? ''])) as {[key: string]: string},
        invoiceDate: data.receiver.invoiceDate.slice(0, 10),
        paymentTerms: data.receiver.paymentTerms ?? '',
      });
    }
    if (data.lines.length > 0) {
      setLines(data.lines.map((line) => ({
        description: line.description,
        itemType: line.itemType,
        itemCode: line.itemCode,
        unitType: line.unitType,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        discountRate: line.discountRate ?? '',
        taxKey: `${line.taxCode}|${line.taxSubtype}`,
      })));
    }
  }, [state.data, setLines, setReceiver]);
  return { id, can, state, codes, bridge, profile, attempts, receiver, setReceiver, lines, setLines, errors, setErrors };
}
 
