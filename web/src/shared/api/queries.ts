import { api, uploadFile } from './client';
import type { PaperState, TrailEvent, StuckDocument, HolderLoad, ArchiveFile, ArchiveItem, ArchiveLink, ArchiveLinkedItem, AttachmentItem, AuditEntry, ChatMessage, DashboardSummary, DmContact, SavedFilter, DmConversation, Delegation, Department, DmMessage, DocumentDetail, DocumentListItem, DocumentType, AdminDocType, AccessUser, AccessOptions, AccessRequestItem, AccessRequestOptions, NotificationItem, Paged, Site, UserWithSites } from './types';
import { ALL_SITES } from '../auth/AuthContext';

const siteOf = (activeSite: string) => (activeSite === ALL_SITES ? null : activeSite);

export const queries = {
  types: () => api<{ items: DocumentType[] }>('/document-types'),
  sites: () => api<{ items: Site[] }>('/sites'),
  users: () => api<{ items: UserWithSites[] }>('/users'),
  departments: () => api<{ items: Department[] }>('/departments'),
  delegations: () => api<{ items: Delegation[] }>('/delegations'),
  documents: (params: URLSearchParams, activeSite: string) =>
    api<Paged<DocumentListItem>>(`/documents?${params.toString()}`, { siteId: siteOf(activeSite) }),
  inbox: (params: URLSearchParams, activeSite: string) => api<Paged<DocumentListItem>>(`/inbox?${params.toString()}`, { siteId: siteOf(activeSite) }),
  detail: (id: string) => api<DocumentDetail>(`/documents/${id}`),
  attachments: (id: string) => api<{ items: AttachmentItem[] }>(`/documents/${id}/attachments`),
  messages: (id: string) => api<{ items: ChatMessage[] }>(`/documents/${id}/messages`),
  dashboard: (params: URLSearchParams, activeSite: string) => api<DashboardSummary>(`/dashboards/summary?${params.toString()}`, { siteId: siteOf(activeSite) }),
  notifications: (params: URLSearchParams) => api<Paged<NotificationItem> & { unread: number }>(`/notifications?${params.toString()}`),
  dmList: () => api<{ items: DmConversation[]; unreadTotal: number }>('/dm/conversations'),
  dmContacts: () => api<{ items: DmContact[] }>('/dm/contacts'),
  dmOpen: (userId: string, documentId?: string) => api<{ id: string; reused: boolean }>('/dm/conversations', { method: 'POST', body: { userId, ...(documentId ? { documentId } : {}) } }),
  dmMessages: (id: string) => api<{ items: DmMessage[] }>(`/dm/conversations/${id}/messages`),
  dmSend: (id: string, body: string) => api<DmMessage>(`/dm/conversations/${id}/messages`, { method: 'POST', body: { body } }),
  dmRead: (id: string) => api<void>(`/dm/conversations/${id}/read`, { method: 'POST', body: {} }),
  savedFilters: () => api<{ items: SavedFilter[] }>('/saved-filters'),
  savedFilterCreate: (name: string, params: SavedFilter['params']) => api<SavedFilter>('/saved-filters', { method: 'POST', body: { name, params } }),
  savedFilterRemove: (id: string) => api<void>(`/saved-filters/${id}`, { method: 'DELETE' }),
  auditLog: (params: URLSearchParams) => api<Paged<AuditEntry>>(`/audit-log?${params.toString()}`),
  adminDocTypes: () => api<{ items: AdminDocType[] }>('/admin/document-types'),
  accessUsers: () => api<{ items: AccessUser[] }>('/access/users'),
  accessOptions: () => api<AccessOptions>('/access/options'),
  accessRequestOptions: () => api<AccessRequestOptions>('/access-requests/options'),
  myAccessRequests: () => api<{ items: AccessRequestItem[] }>('/access-requests/mine'),
  accessRequests: () => api<{ items: AccessRequestItem[]; pending: number }>('/access-requests'),
  notificationPrefs: () => api<{ muted: string[] }>('/notification-prefs'),
  setNotificationPref: (event: string, muted: boolean) => api<void>('/notification-prefs', { method: 'PUT', body: { event, muted } }),
  trackingStuck: (hours: number, siteId?: string) => api<{ items: StuckDocument[] }>(`/tracking/stuck?hours=${hours}${siteId ? `&siteId=${siteId}` : ''}`),
  trackingWorkload: (siteId?: string) => api<{ holders: HolderLoad[] }>(`/tracking/workload${siteId ? `?siteId=${siteId}` : ''}`),
  trackingTrail: (documentId: string) => api<{ events: TrailEvent[] }>(`/tracking/documents/${documentId}/trail`),
  trackingPaper: (documentId: string) => api<PaperState>(`/tracking/documents/${documentId}/paper`),
  trackingSetPaper: (documentId: string, body: { holder: string | null; location: string | null }) => api<PaperState>(`/tracking/documents/${documentId}/paper`, { method: 'PUT', body }),
  archiveItems: (params: URLSearchParams) => api<Paged<ArchiveItem>>(`/archive/items?${params.toString()}`),
  archiveItem: (id: string) => api<{ item: ArchiveItem; files: ArchiveFile[]; links: ArchiveLink[] }>(`/archive/items/${id}`),
  archiveLink: (id: string, documentNumber: string) => api<{ links: ArchiveLink[] }>(`/archive/items/${id}/links`, { method: 'POST', body: { documentNumber } }),
  archiveUnlink: (id: string, documentId: string) => api<void>(`/archive/items/${id}/links/${documentId}`, { method: 'DELETE' }),
  archiveByDocument: (documentId: string) => api<{ items: ArchiveLinkedItem[] }>(`/archive/by-document/${documentId}`),
  archiveCreate: (body: { siteId: string; typeCode: string; title: string; referenceNo?: string; docDate: string; notes?: string }) =>
    api<ArchiveItem>('/archive/items', { method: 'POST', body }),
  archiveImport: (file: File, fields: { siteId: string; typeCode: string; docDate: string }) =>
    uploadFile<{ created: number; duplicates: number; failed: number; rows: { file: string; status: string; error?: string }[] }>('/archive/import', file, fields),
  archiveUpload: (itemId: string, file: File) => uploadFile<ArchiveFile>(`/archive/items/${itemId}/files`, file),
  archiveDelete: (id: string) => api<void>(`/archive/items/${id}`, { method: 'DELETE' }),
  archivePolicy: () => api<{ autoArchiveDays: number }>('/archive/policy'),
  archivePolicySet: (autoArchiveDays: number) => api<{ autoArchiveDays: number }>('/archive/policy', { method: 'PUT', body: { autoArchiveDays } }),
  archiveFileNow: (documentId: string) => api<{ itemId: string; filed: boolean }>(`/archive/documents/${documentId}/file`, { method: 'POST' }),
};
