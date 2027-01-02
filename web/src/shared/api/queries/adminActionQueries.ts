import { api, downloadFile, fetchBlobUrl, uploadFile } from '.././client';
import type {
  Canvas, CanvasNode, ConfigTransferReport, ConfigTransferRow, RoleRecord,
  UserAccountStatus, UserWithSites,
} from '.././types';

type WriteBody = { [key: string]: unknown };

export interface CapabilityOverrideDto {
  key: string; effect: 'allow' | 'deny'; siteId: string | null;
  departmentId?: string | null; expiresAt?: string | null;
}
export interface PdfTemplateFieldDto {
  key: string; label: string; kind: 'text' | 'number' | 'date' | 'checkbox' | 'signature';
  page: number; x: number; y: number; width: number; height: number;
  source: 'acroform' | 'line' | 'box' | 'checkbox' | 'ocr'; confidence?: number;
  norm?: { x: number; y: number; width: number; height: number };
  roleCode?: string | null; acroName?: string;
}
export interface PdfTemplateDto {
  fileName: string | null; fields: PdfTemplateFieldDto[];
  printOffsetX: number; printOffsetY: number;
  kind?: 'acroform' | 'flat' | 'scan'; ocr?: boolean;
  pages?: { width: number; height: number }[];
}
export interface CanvasBoardDto {
  nodes: CanvasNode[]; edges: { from: string; to: string; branch?: string | null }[];
}
export type CsvImportRowStatusDto = 'ready' | 'created' | 'error';
export interface CsvImportReportDto {
  kind: 'users' | 'papers'; dryRun: boolean; total: number; ready: number;
  created: number; failed: number;
  rows: {
    line: number; label: string; status: CsvImportRowStatusDto; id?: string;
    errors: { field: string; message: string }[]; warnings: string[];
  }[];
}

/** adminActionQueries — settings writes: access, cycles, types, users, transfers. */
export const adminActionQueries = {
  setAccessUser: (id: string, body: WriteBody) => api(`/access/users/${id}`, { method: 'PUT', body }),
  userCapabilities: (id: string) =>
    api<{ overrides: CapabilityOverrideDto[] }>(`/access/users/${id}/capabilities`),
  setUserReadOnly: (id: string, readOnly: boolean) =>
    api(`/access/users/${id}/read-only`, { method: 'PUT', body: { readOnly } }),
  setUserCapabilities: (id: string, overrides: WriteBody[]) =>
    api(`/access/users/${id}/capabilities`, { method: 'PUT', body: { overrides } }),
  requestDelegation: (note: string) => api('/delegations/request', { method: 'POST', body: { note } }),
  createDelegation: (body: WriteBody) => api('/delegations', { method: 'POST', body }),
  deleteDelegation: (id: string) => api(`/delegations/${id}`, { method: 'DELETE' }),
  // The delegate's answer: only an accepted delegation is in force.
  acceptDelegation: (id: string) => api(`/delegations/${id}/accept`, { method: 'POST', body: {} }),
  declineDelegation: (id: string) => api(`/delegations/${id}/decline`, { method: 'POST', body: {} }),
  createSite: (body: WriteBody) => api('/sites', { method: 'POST', body }),
  setSiteActive: (id: string, active: boolean) => api(`/sites/${id}`, { method: 'PATCH', body: { active } }),
  setUserSites: (id: string, siteIds: string[]) => api(`/users/${id}/sites`, { method: 'PUT', body: { siteIds } }),
  roles: () => api<{ items: RoleRecord[] }>('/roles'),
  saveRole: (request: { path: string; method: 'POST' | 'PUT'; body: WriteBody }) =>
    api(request.path, { method: request.method, body: request.body }),
  typeCanvas: (id: string) => api<Canvas>(`/admin/document-types/${id}/canvas`),
  saveTypeCanvas: (id: string, nodes: CanvasBoardDto['nodes'], edges: CanvasBoardDto['edges']) =>
    api<Canvas>(`/admin/document-types/${id}/canvas`, { method: 'PUT', body: { nodes, edges } }),
  saveCycleCanvas: (id: string, nodes: CanvasBoardDto['nodes'], edges: CanvasBoardDto['edges']) =>
    api<Canvas>(`/admin/cycles/${id}`, { method: 'PUT', body: { nodes, edges } }),
  autobuildCycle: (body: { roles: string[]; threshold: number | null; thresholdRole: string | null }) =>
    api<CanvasBoardDto>('/admin/cycles/autobuild', { method: 'POST', body }),
  copyCycle: (id: string) => api<{ id: string }>(`/admin/cycles/${id}/copy`, { method: 'POST', body: {} }),
  createDocType: (body: WriteBody) => api('/admin/document-types', { method: 'POST', body }),
  updateDocType: (id: string, body: WriteBody) => api(`/admin/document-types/${id}`, { method: 'PUT', body }),
  pdfTemplate: (typeId: string) => api<PdfTemplateDto>(`/admin/document-types/${typeId}/pdf-template`),
  pdfTemplatePageBlob: (typeId: string, page: number) =>
    fetchBlobUrl(`/admin/document-types/${typeId}/pdf-template/page/${page}`),
  uploadPdfTemplate: (typeId: string, file: File) =>
    uploadFile<PdfTemplateDto & { kind: string }>(`/admin/document-types/${typeId}/pdf-template`, file),
  savePdfTemplateMap: (typeId: string, body: WriteBody) =>
    api(`/admin/document-types/${typeId}/pdf-template/map`, { method: 'PUT', body }),
  // `siteId` follows the location the person is working in; 'all' is the whole company in one list and
  // the server only answers it for the user administrator.
  usersAdmin: (siteId?: string) =>
    api<{ items: UserWithSites[] }>(`/users?includeDisabled=1${siteId ? `&siteId=${encodeURIComponent(siteId)}` : ''}`),
  createUser: (body: WriteBody) => api('/users', { method: 'POST', body }),
  setUserRoles: (id: string, roleCodes: string[]) =>
    api(`/users/${id}/roles`, { method: 'PUT', body: { roleCodes } }),
  setUserStatus: (id: string, status: UserAccountStatus) =>
    api(`/access/users/${id}/status`, { method: 'PATCH', body: { status } }),
  resetUserPassword: (id: string) =>
    api<{ temporaryPassword: string }>(`/access/users/${id}/password-reset`, { method: 'POST' }),
  deleteAccessUser: (id: string) => api(`/access/users/${id}`, { method: 'DELETE' }),
  resetUserPin: (id: string) => api(`/access/users/${id}/pin-reset`, { method: 'POST' }),
  endUserSessions: (id: string) => api(`/access/users/${id}/sessions`, { method: 'DELETE' }),
  createAccessRequest: (body: WriteBody) => api('/access-requests', { method: 'POST', body }),
  cancelAccessRequest: (id: string) => api(`/access-requests/${id}/cancel`, { method: 'POST' }),
  decideAccessRequest: (id: string, action: 'approve' | 'reject', body: unknown) =>
    api(`/access-requests/${id}/${action}`, { method: 'POST', body }),
  configurationTransfers: () => api<{ items: ConfigTransferRow[] }>('/configuration/transfers'),
  importConfiguration: (payload: unknown, dryRun: true) =>
    api<ConfigTransferReport>('/configuration/import', { method: 'POST', body: { file: payload, dryRun } }),
  applyConfigurationImport: (payload: unknown) =>
    api<unknown>('/configuration/import', { method: 'POST', body: { file: payload, dryRun: false } }),
  exportConfiguration: (fileName: string) => downloadFile('/configuration/export', fileName),
  usersImportTemplate: () => downloadFile('/csv-import/users-template', 'users-template.xlsx'),
  csvImport: (body: WriteBody, idempotencyKey: string | null) =>
    api<CsvImportReportDto>('/csv-import', {
      method: 'POST', body, ...(idempotencyKey ? { idempotencyKey } : {}),
    }),
};
