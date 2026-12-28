import { api, downloadFile, fetchBlobUrl, uploadFile } from '.././client';
import type { AttachmentItem, DocumentDetail, DocumentTree } from '.././types';

export interface PaperExtrasDto {
  following: boolean; followerCount: number;
  amountWords: { ar: string; en: string } | null;
  qr: { link: string; modules: string[]; number: string | null };
}
export interface RecurringPaperDto {
  id: string; summary: string; cadence: string; active: boolean;
  nextRunAt: string; typeCode: string; typeNameEn: string; typeNameAr: string;
}
type WriteBody = { [key: string]: unknown };

/** documentActionQueries — paper writes, attachments, extras and downloads. */
export const documentActionQueries = {
  bulkApprove: (items: { id: string; version: number }[]) =>
    api<{ results: { ok: boolean }[] }>('/documents/bulk-approve', { method: 'POST', body: { items } }),
  postMessage: (documentId: string, body: string, mentionUserIds: string[]) =>
    api(`/documents/${documentId}/messages`, { method: 'POST', body: { body, mentionUserIds } }),
  documentLinks: (documentId: string) => api<DocumentTree>(`/documents/${documentId}/links`),
  setWaitingReason: (documentId: string, reason: string | null) =>
    api(`/documents/${documentId}/waiting-reason`, { method: 'PUT', body: { reason } }),
  documentAction: (id: string, action: string, body: WriteBody, idempotencyKey: string) =>
    api(`/documents/${id}/${action}`, { method: 'POST', body, idempotencyKey }),
  approveDocument: (id: string, version: number, idempotencyKey: string) =>
    api(`/documents/${id}/approve`, { method: 'POST', body: { version }, idempotencyKey }),
  forwardDocument: (id: string, userId: string) =>
    api(`/documents/${id}/forward`, { method: 'POST', body: { userId } }),
  reassignDocument: (id: string, version: number, userId: string) =>
    api(`/documents/${id}/reassign`, { method: 'POST', body: { version, userId } }),
  deleteDocument: (id: string, version: number) => api(`/documents/${id}?version=${version}`, { method: 'DELETE' }),
  breakGlass: (id: string, reason: string) =>
    api<DocumentDetail>(`/documents/${id}/break-glass`, { method: 'POST', body: { reason } }),
  patchDocument: (id: string | undefined, body: WriteBody) =>
    api(`/documents/${id}`, { method: 'PATCH', body }),
  createDocument: (body: WriteBody, idempotencyKey: string) =>
    api<{ id: string; version: number }>('/documents', { method: 'POST', body, idempotencyKey }),
  submitDocument: (id: string | undefined, version: number) =>
    api(`/documents/${id}/submit`, { method: 'POST', body: { version } }),
  uploadAttachment: (documentId: string, file: File, slot: string | null) =>
    uploadFile<AttachmentItem>(`/documents/${documentId}/attachments${slot ? `?slot=${encodeURIComponent(slot)}` : ''}`, file),
  downloadAttachment: (id: string, fileName: string) => downloadFile(`/attachments/${id}/download`, fileName),
  downloadAttachmentsZip: (documentId: string) =>
    downloadFile(`/documents/${documentId}/attachments.zip`, `${documentId}.zip`),
  documentSignatureBlob: (documentId: string, stepNo: number, revision: number) =>
    fetchBlobUrl(`/documents/${documentId}/signatures/${stepNo}?revision=${revision}`),
  paperExtras: (documentId: string) => api<PaperExtrasDto>(`/documents/${documentId}/extras`),
  recurringPapers: () => api<{ items: RecurringPaperDto[] }>('/recurring-papers'),
  followPaper: (documentId: string, on: boolean) =>
    api(`/documents/${documentId}/follow`, { method: on ? 'POST' : 'DELETE', body: {} }),
  makeRecurring: (documentId: string, cadence: string) =>
    api(`/documents/${documentId}/recurring`, { method: 'POST', body: { cadence } }),
  setRecurringActive: (id: string, active: boolean) =>
    api(`/recurring-papers/${id}`, { method: 'PATCH', body: { active } }),
  deleteRecurring: (id: string) => api(`/recurring-papers/${id}`, { method: 'DELETE', body: {} }),
  downloadDocumentPdf: (id: string, lang: 'ar' | 'en', fileName: string) =>
    downloadFile(`/documents/${id}/pdf?lang=${lang}`, fileName),
  downloadDocumentPdfForm: (id: string, mode: 'full' | 'inputs', fileName: string) =>
    downloadFile(`/documents/${id}/pdf-form?mode=${mode}`, fileName),
};
