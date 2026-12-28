import { api } from '.././client';
import type { EtaInvoiceState, EtaProfile, EtaSubmission, EtaTaxCode } from '.././types';

type WriteBody = { [key: string]: unknown };

/** etaQueries — the ETA paper, profile, bridge and tax-code reads/writes. */
export const etaQueries = {
  etaDocument: (id: string) => api<EtaInvoiceState>(`/documents/${id}/eta`),
  etaTaxCodes: (siteId: string | undefined) => api<EtaTaxCode[]>(`/eta/tax-codes?siteId=${siteId}`),
  etaBridge: () => api<{ configured: boolean }>('/eta/bridge'),
  etaProfile: (siteId: string | undefined) => api<EtaProfile>(`/eta/profile?siteId=${siteId}`),
  saveEtaProfile: (siteId: string, body: WriteBody) =>
    api(`/eta/profile?siteId=${siteId}`, { method: 'PUT', body }),
  etaAttempts: (id: string) => api<EtaSubmission[]>(`/documents/${id}/eta/attempts`),
  saveEtaDocument: (id: string, body: WriteBody) => api(`/documents/${id}/eta`, { method: 'PUT', body }),
  etaGenerate: (id: string) =>
    api<{ total: string; canonicalHash: string }>(`/documents/${id}/eta/generate`, { method: 'POST' }),
  etaSign: (id: string) => api<{ status: string }>(`/documents/${id}/eta/sign`, { method: 'POST' }),
  etaSubmit: (id: string) =>
    api<{ outcome: string; httpStatus: number; etaUuid: string | null; errorCode: string | null }>(
      `/documents/${id}/eta/submit`, { method: 'POST' },
    ),
  saveEtaTaxCode: (siteId: string, body: {
    code: string; subtype: string; nameEn: string; nameAr: string; rate: number; active: boolean;
  }) => api(`/eta/tax-codes?siteId=${siteId}`, { method: 'PUT', body }),
  deleteEtaTaxCode: (siteId: string, code: string, subtype: string) =>
    api(`/eta/tax-codes/${encodeURIComponent(code)}/${encodeURIComponent(subtype)}?siteId=${siteId}`, { method: 'DELETE' }),
};
