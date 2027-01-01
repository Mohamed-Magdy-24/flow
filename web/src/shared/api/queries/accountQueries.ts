import { api } from '.././client';
import type { AccessOptions, AccessRequestItem, AccessRequestOptions, AccessUser, AdminDocType, AuditEntry, DocumentType, Paged, PaperGrant, PaperGrantRow, PaperPermissionOverview, PrintRecord, PrintSheet } from '.././types';

export interface QuietHours { enabled: boolean; startMinute: number; endMinute: number; timeZone: string; snoozedUntil: string | null; digestMinutes: number }

/** accountQueries — one domain slice of the queries object. */
export const accountQueries = {
  auditLog: (params: URLSearchParams) => api<Paged<AuditEntry>>(`/audit-log?${params.toString()}`),
  adminDocTypes: () => api<{ items: AdminDocType[] }>('/admin/document-types'),
  documentTypes: () => api<{ items: DocumentType[] }>('/document-types'),
  accessUsers: () => api<{ items: AccessUser[] }>('/access/users'),
  accessOptions: () => api<AccessOptions>('/access/options'),
  paperPermissions: () => api<PaperPermissionOverview>('/access/paper-permissions'),
  paperPermissionsOf: (userId: string) => api<{ grants: PaperGrantRow[] }>(`/access/users/${userId}/paper-permissions`),
  setPaperPermissions: (userId: string, grants: PaperGrant[]) => api<{ grants: PaperGrantRow[] }>(`/access/users/${userId}/paper-permissions`, { method: 'PUT', body: { grants } }),
  printSheet: (id: string) => api<PrintSheet>(`/documents/${id}/print-sheet`),
  recordPrint: (id: string, copy: 'soft' | 'hard') => api<{ id: string }>(`/documents/${id}/prints`, { method: 'POST', body: { copy } }),
  printHistory: (id: string) => api<{ items: PrintRecord[] }>(`/documents/${id}/prints`),
  accessRequestOptions: () => api<AccessRequestOptions>('/access-requests/options'),
  myAccessRequests: () => api<{ items: AccessRequestItem[] }>('/access-requests/mine'),
  accessRequests: () => api<{ items: AccessRequestItem[]; pending: number }>('/access-requests'),
  notificationPrefs: () => api<{ muted: string[]; events: string[] }>('/notification-prefs'),
  setNotificationPref: (event: string, muted: boolean) => api<void>('/notification-prefs', { method: 'PUT', body: { event, muted } }),
  quietHours: () => api<QuietHours>('/notification-prefs/quiet-hours'),
  setQuietHours: (body: { enabled: boolean; startMinute: number; endMinute: number; timeZone: string; digestMinutes?: number }) =>
    api<QuietHours>('/notification-prefs/quiet-hours', { method: 'PUT', body }),
  setSnooze: (until: string | null) => api<QuietHours>('/notification-prefs/snooze', { method: 'PUT', body: { until } }),
  pushConfig: () => api<{ fcmConfigured: boolean; webPushConfigured: boolean; webPushPublicKey: string | null }>('/push/config'),
  putPushSubscription: (body: {
    channel: 'web';
    platform: 'web';
    locale: 'ar' | 'en';
    endpoint: string;
    keys: { p256dh: string; auth: string };
    expirationTime: number | null;
  }) => api<void>('/push/subscriptions', { method: 'PUT', body }),
  deletePushSubscription: (endpoint: string) =>
    api<void>('/push/subscriptions', { method: 'DELETE', body: { channel: 'web', endpoint } }),
  pushTest: () => api<void>('/push/test', { method: 'POST', body: {} }),
};
