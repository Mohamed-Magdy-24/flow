import { api, downloadFile, fetchBlobUrl } from '.././client';
import type { BudgetLine, MeasurePaper, PersonMonitoring } from '.././types';

type WriteBody = { [key: string]: unknown };

/** The year and, when the reader asks for them, the two months that narrow it. */
function monthParams(year: number, fromMonth?: string, toMonth?: string): string {
  const q = new URLSearchParams({ year: String(year) });
  if (fromMonth) q.set('fromMonth', fromMonth);
  if (toMonth) q.set('toMonth', toMonth);
  return q.toString();
}

export interface SetupStateDto {
  steps: {
    key: string; titleEn: string; titleAr: string; path: string;
    done: boolean; required: boolean; count: number;
  }[];
  percentComplete: number; ready: boolean; nextStepKey: string | null;
}
export interface WhatsAppStatusDto {
  configured: boolean; missing?: string[]; templateName?: string; templateLanguage?: string;
  maxParameters?: number; webhookConfigured?: boolean;
}
export type WhatsAppDeliveryStateDto = 'sent' | 'delivered' | 'read' | 'failed';
export interface WhatsAppDeliveryDto {
  id: string; status: WhatsAppDeliveryStateDto;
  recipientMasked: string; senderName: string | null; errorCode: string | null;
  sentAt: string; updatedAt: string;
}
export interface DemoDataDto {
  demoDrafts: number; demoTenant: { code: string; active: boolean } | null;
}
export interface ImapStatusDto {
  configured: boolean; enabled: boolean; tls: 'implicit' | 'starttls' | 'none';
  requireSenderAuth: boolean; missing: string[]; pollSeconds: number;
  lastPollAt: string | null; lastSuccessAt: string | null; lastErrorCategory: string | null;
  consecutiveFailures: number; nextPollAt: string | null;
  lastResult: { unseen: number; created: number; replayed: number; failed: number; oversize: number } | null;
}

/** operationsActionQueries — budgets, notifications, portal, tracking, productivity. */
export const operationsActionQueries = {
  budgets: (year: number) => api<{ items: BudgetLine[] }>(`/budgets?year=${year}`),
  saveBudget: (body: {
    departmentId: string; docTypeId: string; fiscalYear: number; allocated: number; currency: string;
  }) => api('/budgets', { method: 'PUT', body }),
  dashboardDownloadProbe: () => api('/dashboards/summary?months=1&download=1'),
  monitoringPeople: (year: number, siteId: string, fromMonth?: string, toMonth?: string) =>
    api<{ year: number; scope: 'all' | 'department'; items: PersonMonitoring[] }>(
      `/monitoring/people?${monthParams(year, fromMonth, toMonth)}`, { siteId }),
  monitoringPapers: (year: number, measure: string, siteId: string, fromMonth?: string, toMonth?: string) =>
    api<{ items: MeasurePaper[] }>(`/monitoring/papers?${monthParams(year, fromMonth, toMonth)}&measure=${measure}`, { siteId }),
  announce: (body: WriteBody) => api<{ sent: number }>('/announce', { method: 'POST', body }),
  notificationsReadAll: () => api('/notifications/read-all', { method: 'POST' }),
  notificationRead: (id: string) => api(`/notifications/${id}/read`, { method: 'POST' }),
  notificationAct: (id: string, body: WriteBody) => api(`/notifications/${id}/act`, { method: 'POST', body }),
  portalPaperPdfBlob: (connectionId: string, uuid: string) =>
    fetchBlobUrl(`/portal/connections/${connectionId}/papers/${encodeURIComponent(uuid)}/pdf`),
  downloadPortalPaperPdf: (connectionId: string, uuid: string, fileName: string) =>
    downloadFile(`/portal/connections/${connectionId}/papers/${encodeURIComponent(uuid)}/pdf?download=1`, fileName),
  trackingTransfer: (documentId: string, userId: string | null) =>
    api(`/tracking/documents/${documentId}/transfer`, { method: 'POST', body: { userId } }),
  trackingRemind: (documentId: string) =>
    api<{ sent: number }>(`/tracking/documents/${documentId}/remind`, { method: 'POST' }),
  downloadArchiveFile: (id: string, fileName: string) =>
    downloadFile(`/archive/files/${id}/download`, fileName),
  setupAssistant: () => api<SetupStateDto>('/setup-assistant'),
  whatsappStatus: () => api<WhatsAppStatusDto>('/productivity/whatsapp/status'),
  whatsappDeliveries: () => api<{ items: WhatsAppDeliveryDto[] }>('/productivity/whatsapp/deliveries'),
  imapStatus: () => api<ImapStatusDto>('/productivity/email-imap/status'),
  demoData: () => api<DemoDataDto>('/admin/demo-data'),
  demoDataAction: (action: string) => api('/admin/demo-data', { method: 'POST', body: { action } }),
  emailPaper: (rawEmail: string) => api('/productivity/email-paper', { method: 'POST', body: { rawEmail } }),
  whatsappSend: (phone: string, message: string, parameters: readonly string[]) =>
    api<{ sent: boolean; manualLink: string | null }>('/productivity/whatsapp/send', {
      method: 'POST', body: { phone, message, parameters },
    }),
  // The report path itself is built by the productivity DTO (reportDownload);
  // this is only the authenticated download of that named target.
  downloadReportTarget: (target: { url: string; fileName: string }) =>
    downloadFile(target.url, target.fileName),
};
