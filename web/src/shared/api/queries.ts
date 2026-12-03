import { api } from './client';
import type { AttachmentItem, ChatMessage, DashboardSummary, DmConversation, DmMessage, DocumentDetail, DocumentListItem, DocumentType, NotificationItem, Paged, Site, UserWithSites } from './types';
import { ALL_SITES } from '../auth/AuthContext';

const siteOf = (activeSite: string) => (activeSite === ALL_SITES ? null : activeSite);

export const queries = {
  types: () => api<{ items: DocumentType[] }>('/document-types'),
  sites: () => api<{ items: Site[] }>('/sites'),
  users: () => api<{ items: UserWithSites[] }>('/users'),
  documents: (params: URLSearchParams, activeSite: string) =>
    api<Paged<DocumentListItem>>(`/documents?${params.toString()}`, { siteId: siteOf(activeSite) }),
  inbox: (params: URLSearchParams, activeSite: string) => api<Paged<DocumentListItem>>(`/inbox?${params.toString()}`, { siteId: siteOf(activeSite) }),
  detail: (id: string) => api<DocumentDetail>(`/documents/${id}`),
  attachments: (id: string) => api<{ items: AttachmentItem[] }>(`/documents/${id}/attachments`),
  messages: (id: string) => api<{ items: ChatMessage[] }>(`/documents/${id}/messages`),
  dashboard: (params: URLSearchParams, activeSite: string) => api<DashboardSummary>(`/dashboards/summary?${params.toString()}`, { siteId: siteOf(activeSite) }),
  notifications: (params: URLSearchParams) => api<Paged<NotificationItem> & { unread: number }>(`/notifications?${params.toString()}`),
  dmList: () => api<{ items: DmConversation[]; unreadTotal: number }>('/dm/conversations'),
  dmMessages: (id: string) => api<{ items: DmMessage[] }>(`/dm/conversations/${id}/messages`),
  dmSend: (id: string, body: string) => api<DmMessage>(`/dm/conversations/${id}/messages`, { method: 'POST', body: { body } }),
  dmRead: (id: string) => api<void>(`/dm/conversations/${id}/read`, { method: 'POST', body: {} }),
};
