import { api, uploadFile } from '.././client';
import type { ArchiveFile, ArchiveImportReport, ArchiveItem, ArchiveLink, ArchiveLinkedItem, AutomationDefinition, AutomationDelivery, AutomationOverview, AutomationRun, AutomationRunDetail, AutomationWorkflow, AutomationWorkflowDetail, DocumentMovement, HolderLoad, MovementTargets, Paged, PaperState, StuckDocument, TrailEvent } from '.././types';

/** operationsQueries — one domain slice of the queries object. */
export const operationsQueries = {
  trackingStuck: (hours: number, siteId?: string, type?: string, holder?: string, from?: string, to?: string, whose?: string) => {
    const q = new URLSearchParams({ hours: String(hours) });
    if (siteId) q.set('siteId', siteId);
    if (type) q.set('type', type);
    if (holder) q.set('holder', holder);
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    if (whose && whose !== 'all') q.set('whose', whose);
    return api<{ items: StuckDocument[] }>(`/tracking/stuck?${q.toString()}`);
  },
  trackingWorkload: (siteId?: string) => api<{ holders: HolderLoad[] }>(`/tracking/workload${siteId ? `?siteId=${siteId}` : ''}`),
  trackingTrail: (documentId: string) => api<{ events: TrailEvent[] }>(`/tracking/documents/${documentId}/trail`),
  trackingPaper: (documentId: string) => api<PaperState>(`/tracking/documents/${documentId}/paper`),
  trackingSetPaper: (documentId: string, body: { holder: string | null; location: string | null }) => api<PaperState>(`/tracking/documents/${documentId}/paper`, { method: 'PUT', body }),
  trackingMovements: (documentId: string) => api<{ items: DocumentMovement[] }>(`/tracking/documents/${documentId}/movements`),
  trackingMovementTargets: (documentId: string) => api<MovementTargets>(`/tracking/documents/${documentId}/movement-targets`),
  trackingSendMovement: (documentId: string, body: { toSiteId: string; note?: string }) => api<{ id: string }>(`/tracking/documents/${documentId}/movements`, { method: 'POST', body }),
  trackingReceiveMovement: (documentId: string, movementId: string) => api<null>(`/tracking/documents/${documentId}/movements/${movementId}/receive`, { method: 'POST' }),
  archiveItems: (params: URLSearchParams) => api<Paged<ArchiveItem>>(`/archive/items?${params.toString()}`),
  archiveItem: (id: string) => api<{ item: ArchiveItem; files: ArchiveFile[]; links: ArchiveLink[] }>(`/archive/items/${id}`),
  archiveLink: (id: string, documentNumber: string) => api<{ links: ArchiveLink[] }>(`/archive/items/${id}/links`, { method: 'POST', body: { documentNumber } }),
  archiveUnlink: (id: string, documentId: string) => api<void>(`/archive/items/${id}/links/${documentId}`, { method: 'DELETE' }),
  archiveByDocument: (documentId: string) => api<{ items: ArchiveLinkedItem[] }>(`/archive/by-document/${documentId}`),
  archiveCreate: (body: { siteId: string; typeCode: string; title: string; referenceNo?: string; docDate: string; notes?: string }) =>
    api<ArchiveItem>('/archive/items', { method: 'POST', body }),
  archiveImport: (file: File, fields: { siteId: string; typeCode: string; docDate: string }) =>
    uploadFile<ArchiveImportReport>('/archive/import', file, fields),
  archiveUpload: (itemId: string, file: File) => uploadFile<ArchiveFile>(`/archive/items/${itemId}/files`, file),
  archiveDelete: (id: string) => api<void>(`/archive/items/${id}`, { method: 'DELETE' }),
  archivePolicy: () => api<{ autoArchiveDays: number }>('/archive/policy'),
  archivePolicySet: (autoArchiveDays: number) => api<{ autoArchiveDays: number }>('/archive/policy', { method: 'PUT', body: { autoArchiveDays } }),
  archiveFileNow: (documentId: string) => api<{ itemId: string; filed: boolean }>(`/archive/documents/${documentId}/file`, { method: 'POST' }),
  automationOverview: () => api<AutomationOverview>('/automation/overview'),
  automationWorkflows: () => api<{ items: AutomationWorkflow[] }>('/automation/workflows'),
  automationWorkflow: (id: string) => api<AutomationWorkflowDetail>(`/automation/workflows/${id}`),
  createAutomationWorkflow: (body: { nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string }) =>
    api<{ id: string }>('/automation/workflows', { method: 'POST', body }),
  updateAutomationWorkflow: (id: string, body: { nameEn?: string; nameAr?: string; siteId?: string | null; ownerUserId?: string; actingUserId?: string }) =>
    api<void>(`/automation/workflows/${id}`, { method: 'PATCH', body }),
  archiveAutomationWorkflow: (id: string) => api<void>(`/automation/workflows/${id}`, { method: 'DELETE' }),
  saveAutomationDefinition: (id: string, definition: AutomationDefinition) =>
    api<{ versionId: string; versionNo: number; issues: { code: string; nodeId?: string; detail?: string }[]; warnings?: { code: string; nodeId?: string; detail?: string }[] }>(`/automation/workflows/${id}/definition`, { method: 'PUT', body: { definition } }),
  publishAutomationWorkflow: (id: string, versionId?: string) =>
    api<{ versionId: string; versionNo: number }>(`/automation/workflows/${id}/publish`, { method: 'POST', ...(versionId ? { body: { versionId } } : {}) }),
  pauseAutomationWorkflow: (id: string) => api<void>(`/automation/workflows/${id}/pause`, { method: 'POST' }),
  resumeAutomationWorkflow: (id: string) => api<void>(`/automation/workflows/${id}/resume`, { method: 'POST' }),
  automationDeliveries: (id: string) => api<{ items: AutomationDelivery[] }>(`/automation/workflows/${id}/deliveries`),
  issueAutomationToken: (id: string, label: string) => api<{ token: string }>(`/automation/workflows/${id}/tokens`, { method: 'POST', body: { label } }),
  revokeAutomationToken: (id: string, tokenId: string) => api<void>(`/automation/workflows/${id}/tokens/${tokenId}`, { method: 'DELETE' }),
  automationRuns: (filter: { workflowId?: string; status?: string; documentId?: string; limit?: number }) => {
    const q = new URLSearchParams(Object.entries(filter).filter(([, v]) => v !== undefined && v !== '') as [string, string][]).toString();
    return api<{ items: AutomationRun[] }>(`/automation/runs${q ? `?${q}` : ''}`);
  },
  automationRun: (id: string) => api<AutomationRunDetail>(`/automation/runs/${id}`),
  cancelAutomationRun: (id: string) => api<void>(`/automation/runs/${id}/cancel`, { method: 'POST' }),
  replayAutomationStep: (id: string) => api<void>(`/automation/steps/${id}/replay`, { method: 'POST' }),
};
