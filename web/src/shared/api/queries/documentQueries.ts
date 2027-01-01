import { siteOf } from './SiteOf';
import { uploadFile } from '../client';
import { fetchBlobUrl } from '../client';
import { api } from '.././client';
import type { AttachmentItem, ChatMessage, CycleHealthRow, DashboardSummary, DecisionTimeReport, GlobalSearchItem, DmContact, DmConversation, DmMessage, DmSticker, DocumentDetail, DocumentListItem, MySignature, NotificationItem, OpenReceipt, Paged, SavedFilter } from '.././types';

/** documentQueries — one domain slice of the queries object. */
export const documentQueries = {
  documents: (params: URLSearchParams, activeSite: string) =>
    api<Paged<DocumentListItem>>(`/documents?${params.toString()}`, { siteId: siteOf(activeSite) }),
  inbox: (params: URLSearchParams, activeSite: string) => api<Paged<DocumentListItem>>(`/inbox?${params.toString()}`, { siteId: siteOf(activeSite) }),
  detail: (id: string) => api<DocumentDetail>(`/documents/${id}`),
  documentOpens: (id: string) => api<{ items: OpenReceipt[] }>(`/documents/${id}/opens`),
  mySignatures: () => api<{ items: MySignature[] }>('/me/signatures'),
  addMySignature: (body: { mime: 'image/png'; data: string; label?: string; activate?: boolean }) =>
    api<MySignature>('/me/signatures', { method: 'POST', body }),
  updateMySignature: (id: string, body: { label?: string; signature?: { mime: 'image/png'; data: string } }) =>
    api<MySignature>(`/me/signatures/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  activateMySignature: (id: string) => api<MySignature>(`/me/signatures/${encodeURIComponent(id)}/activate`, { method: 'POST', body: {} }),
  removeMySignature: (id: string) => api<void>(`/me/signatures/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  attachments: (id: string) => api<{ items: AttachmentItem[] }>(`/documents/${id}/attachments`),
  messages: (id: string) => api<{ items: ChatMessage[] }>(`/documents/${id}/messages`),
  dashboard: (params: URLSearchParams, activeSite: string) => {
    const withZone = new URLSearchParams(params);
    if (!withZone.has('tz')) withZone.set('tz', Intl.DateTimeFormat().resolvedOptions().timeZone);
    return api<DashboardSummary>(`/dashboards/summary?${withZone.toString()}`, { siteId: siteOf(activeSite) });
  },
  globalSearch: (q: string, activeSite: string) =>
    api<{ items: GlobalSearchItem[] }>(`/search?q=${encodeURIComponent(q)}&limit=10`, { siteId: siteOf(activeSite) }),
  decisionTime: (activeSite: string) =>
    api<DecisionTimeReport>('/dashboards/decision-time', { siteId: siteOf(activeSite) }),
  cycleHealth: (activeSite: string) =>
    api<{ items: CycleHealthRow[]; months: number }>('/dashboards/cycle-health?months=6', { siteId: siteOf(activeSite) }),
  notifications: (params: URLSearchParams) => api<Paged<NotificationItem> & { unread: number }>(`/notifications?${params.toString()}`),
  dmList: (includeArchived = false) => api<{ items: DmConversation[]; unreadTotal: number }>(`/dm/conversations${includeArchived ? '?includeArchived=1' : ''}`),
  dmPin: (id: string, pinned: boolean) => api<void>(`/dm/conversations/${id}/pin`, { method: 'POST', body: { pinned } }),
  dmArchive: (id: string, archived: boolean) => api<void>(`/dm/conversations/${id}/archive`, { method: 'POST', body: { archived } }),
  dmContacts: () => api<{ items: DmContact[] }>('/dm/contacts'),
  dmOpen: (userId: string, documentId?: string) => api<{ id: string; reused: boolean }>('/dm/conversations', { method: 'POST', body: { userId, ...(documentId ? { documentId } : {}) } }),
  dmMessages: (id: string) => api<{ items: DmMessage[] }>(`/dm/conversations/${id}/messages`),
  dmSend: (id: string, body: string, documentId?: string, attachmentId?: string) =>
    api<DmMessage>(`/dm/conversations/${id}/messages`, {
      method: 'POST',
      body: { body, ...(documentId ? { documentId } : {}), ...(attachmentId ? { attachmentId } : {}) },
    }),
  /** A photo or a document into a chat: the file belongs to the conversation (his section 14). */
  dmUpload: (id: string, file: File) =>
    uploadFile<{ id: string; fileName: string; mimeType: string; byteSize: number }>(`/dm/conversations/${id}/attachments`, file),
  dmAttachmentUrl: (attachmentId: string) => fetchBlobUrl(`/dm/attachments/${attachmentId}/download`),
  /** A person's own stickers, and making one from a picture (his section 14). */
  dmStickers: () => api<{ items: DmSticker[] }>('/dm/stickers'),
  dmStickerCreate: (file: File) => uploadFile<DmSticker>('/dm/stickers', file),
  dmStickerRemove: (id: string) => api<void>(`/dm/stickers/${id}`, { method: 'DELETE' }),
  dmStickerUrl: (id: string) => fetchBlobUrl(`/dm/stickers/${id}/file`),
  dmSendSticker: (id: string, stickerId: string) =>
    api<DmMessage>(`/dm/conversations/${id}/stickers`, { method: 'POST', body: { stickerId } }),
  /** His decision: a paper received in a chat runs a NEW paper of the same type on the same cycle. */
  dmRerunPaper: (conversationId: string, documentId: string) =>
    api<{ id: string; number: string | null }>(`/dm/conversations/${conversationId}/papers/${documentId}/rerun`, { method: 'POST' }),
  dmRead: (id: string) => api<void>(`/dm/conversations/${id}/read`, { method: 'POST', body: {} }),
  savedFilters: () => api<{ items: SavedFilter[] }>('/saved-filters'),
  savedFilterCreate: (name: string, params: SavedFilter['params']) => api<SavedFilter>('/saved-filters', { method: 'POST', body: { name, params } }),
  savedFilterUpdate: (id: string, body: { name?: string; params?: SavedFilter['params'] }) =>
    api<SavedFilter>(`/saved-filters/${id}`, { method: 'PATCH', body }),
  savedFilterShare: (id: string, body: { subjectKind: 'user' | 'role' | 'site'; userId?: string; role?: string; siteId?: string }) =>
    api<SavedFilter>(`/saved-filters/${id}/shares`, { method: 'POST', body }),
  savedFilterUnshare: (id: string, shareId: string) => api<SavedFilter>(`/saved-filters/${id}/shares/${shareId}`, { method: 'DELETE' }),
  savedFilterRemove: (id: string) => api<void>(`/saved-filters/${id}`, { method: 'DELETE' }),
};
