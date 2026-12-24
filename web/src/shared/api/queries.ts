import { api, uploadFile } from './client';
import type { AccessOptions, AccessRequestItem, AccessRequestOptions, AccessRule, AccessUser, AdminDocType, ArchiveFile, ArchiveItem, ArchiveLink, ArchiveLinkedItem, AttachmentItem, AuditEntry, AutomationDefinition, AutomationDelivery, AutomationOverview, AutomationRun, AutomationRunDetail, AutomationWorkflow, AutomationWorkflowDetail, ChatMessage, CycleCanvas, DashboardSummary, Delegation, Department, DmContact, DmConversation, DmMessage, DocumentDetail, DocumentListItem, DocumentMovement, DocumentType, HolderLoad, Integration, IntegrationCall, IntegrationDetail, IntegrationShare, IntegrationSource, MovementTargets, MySignature, NavArchivePaper, NavArchiveSource, NavModule, NavModuleRecord, PortalConnection, PortalPaper, SourceTestResult, NotificationItem, OpenReceipt, Paged, PaperGrant, PaperGrantRow, PaperPermissionOverview, PaperState, PersonAccess, PrintRecord, PrintSheet, RuleActionOption, RuleBody, RuleHistoryEntry, SavedFilter, Site, StuckDocument, TrailEvent, UserWithSites, WhyAnswer } from './types';
import { ALL_SITES } from '../auth/AuthContext';

const siteOf = (activeSite: string) => (activeSite === ALL_SITES ? null : activeSite);

export const queries = {
  rules: () => api<{ rules: AccessRule[]; actions: RuleActionOption[] }>('/rules'),
  createRule: (body: RuleBody) => api<{ id: string; code: string }>('/rules', { method: 'POST', body }),
  updateRule: (id: string, body: RuleBody) => api<void>(`/rules/${id}`, { method: 'PATCH', body }),
  deleteRule: (id: string) => api<void>(`/rules/${id}`, { method: 'DELETE' }),
  ruleStages: () => api<{ items: { id: string; label: string; cycle: string; stepNo: number; roleCode: string; typeCodes: string[] }[] }>('/rules/stages'),
  ruleHistory: (code?: string) => api<{ entries: RuleHistoryEntry[] }>(`/rules/history${code ? `?code=${encodeURIComponent(code)}` : ''}`),
  rulesWhy: (params: { userId: string; documentId?: string; action?: string }) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => Boolean(v)) as [string, string][]).toString();
    return api<WhyAnswer>(`/rules/why?${q}`);
  },
  rulesWhoPerson: (userId: string) => api<PersonAccess>(`/rules/who/person/${userId}`),

  types: () => api<{ items: DocumentType[] }>('/document-types'),
  sites: () => api<{ items: Site[] }>('/sites'),
  users: () => api<{ items: UserWithSites[] }>('/users'),
  departments: () => api<{ items: Department[] }>('/departments'),
  adminCycles: () => api<{ items: CycleCanvas[] }>('/admin/cycles'),
  integrations: () => api<{ items: Integration[] }>('/integrations'),
  /** Only the connections this account can use right now: its own, and the ones shared with it. */
  usableIntegrations: () => api<{ items: Integration[] }>('/integrations/usable'),
  integration: (id: string) => api<IntegrationDetail>(`/integrations/${id}`),
  integrationShares: (id: string) => api<{ items: IntegrationShare[] }>(`/integrations/${id}/shares`),
  shareIntegration: (id: string, body: { subjectKind: 'user' | 'role' | 'site'; userId?: string; role?: string; siteId?: string; note?: string }) =>
    api<{ id: string }>(`/integrations/${id}/shares`, { method: 'POST', body }),
  revokeIntegrationShare: (id: string, shareId: string) => api<{ stopped: number }>(`/integrations/${id}/shares/${shareId}`, { method: 'DELETE' }),
  testIntegration: (id: string) => api<{ ok: boolean; status: number | null; latencyMs: number; error: string | null }>(`/integrations/${id}/test`, { method: 'POST', body: {} }),
  revokeIntegration: (id: string, reason?: string) => api<{ stopped: number }>(`/integrations/${id}/revoke`, { method: 'POST', body: reason ? { reason } : {} }),
  sendThroughConnection: (documentId: string, integrationId: string) => api<{ queued: number }>(`/documents/${documentId}/integrations/${integrationId}/send`, { method: 'POST', body: {} }),
  createIntegration: (body: { code: string; nameEn: string; nameAr: string; siteId?: string | null; enabled: boolean }) => api<{ id: string }>('/integrations', { method: 'POST', body }),
  addIntegrationEndpoint: (id: string, body: { direction: 'inbound' | 'outbound'; url: string | null; method: 'POST'; headers: Record<string, string>; bodyTemplate: string | null; timeoutMs: number; secret: string | null; cycleNodeId: string | null }) =>
    api<{ id: string }>(`/integrations/${id}/endpoints`, { method: 'POST', body }),
  issueIntegrationToken: (id: string, body: { label: string }) => api<{ token: string }>(`/integrations/${id}/tokens`, { method: 'POST', body }),
  addIntegrationMapping: (id: string, body: {
    targetKind: 'create_document' | 'change_status' | 'push_document';
    typeCode?: string | null;
    siteId?: string | null;
    statusCode?: string | null;
    createdByUserId?: string | null;
    idempotencyField?: string;
    requiredFields?: string[];
    fieldMap: Record<string, string>;
    triggerStatusCode?: string | null;
    referenceField?: string | null;
    sourceId?: string | null;
    targetEntitySet?: string | null;
    codeResponseField?: string | null;
    updateMethod?: 'PATCH' | 'MERGE' | 'PUT' | null;
  }) => api<{ id: string }>(`/integrations/${id}/mappings`, { method: 'POST', body }),
  integrationSources: (id: string) => api<{ items: IntegrationSource[] }>(`/integrations/${id}/sources`),
  addIntegrationSource: (
    id: string,
    body: {
      kind: 'odata'; name: string; serviceUrl: string; entitySet: string; filter: string | null; keyField: string; top: number;
      headers: Record<string, string>; secret: string | null;
      authMode: 'none' | 'bearer' | 'basic' | 'ntlm'; authUsername: string | null; authDomain: string | null;
      archiveTitleField: string | null; archiveDateField: string | null; archiveTypeField: string | null;
    },
  ) => api<{ id: string; warning: string | null }>(`/integrations/${id}/sources`, { method: 'POST', body }),
  pullIntegrationSource: (id: string, sourceId: string) =>
    api<{ created: number; updated: number; skipped: number; errors: number }>(`/integrations/${id}/sources/${sourceId}/pull`, { method: 'POST' }),
  testIntegrationSource: (id: string, sourceId: string) =>
    api<SourceTestResult>(`/integrations/${id}/sources/${sourceId}/test`, { method: 'POST' }),
  navArchiveSources: () => api<{ items: NavArchiveSource[] }>('/archive/navision/sources'),
  navArchivePapers: (integrationId: string, sourceId: string, params: URLSearchParams) =>
    api<{ items: NavArchivePaper[]; total: number; truncated: boolean; mine: boolean; ownerName: string | null; page: number; pageSize: number }>(
      `/archive/navision/${integrationId}/${sourceId}/papers?${params.toString()}`,
    ),
  navModules: () => api<{ items: NavModule[] }>('/navision/modules'),
  navModuleRecords: (integrationId: string, sourceId: string, params: URLSearchParams) =>
    api<{ items: NavModuleRecord[]; total: number; truncated: boolean; keyField: string; entitySet: string; writable: boolean; latencyMs: number; page: number; pageSize: number }>(
      `/navision/modules/${integrationId}/${sourceId}/records?${params.toString()}`,
    ),
  navModuleWrite: (
    integrationId: string,
    sourceId: string,
    body: { action: 'create' | 'update' | 'delete'; key?: string; values?: Record<string, string> },
  ) => api<{ ok: boolean; status: number; body: string; latencyMs: number }>(`/navision/modules/${integrationId}/${sourceId}/records`, { method: 'POST', body }),
  portalConnections: () => api<{ items: PortalConnection[] }>('/portal/connections'),
  portalConnect: (body: { username: string; password: string; environment: 'preproduction' | 'production'; siteId: string | null }) =>
    api<PortalConnection>('/portal/connections', { method: 'POST', body }),
  portalDisconnect: (id: string) => api<void>(`/portal/connections/${id}`, { method: 'DELETE' }),
  portalPapers: (id: string, params: URLSearchParams) =>
    api<{ items: PortalPaper[]; total: number; companyName: string | null; taxRegistrationNo: string | null; page: number; pageSize: number }>(
      `/portal/connections/${id}/papers?${params.toString()}`,
    ),
  runPush: () => api<{ queuedForPush: number; sent: number; failed: number; dead: number; codes: number }>('/integrations/push/run', { method: 'POST' }),
  removeIntegrationMapping: (id: string, mappingId: string) => api<void>(`/integrations/${id}/mappings/${mappingId}`, { method: 'DELETE' }),
  integrationCalls: (filter: { direction?: string; state?: string; documentId?: string }) => {
    const q = new URLSearchParams(Object.entries(filter).filter(([, v]) => Boolean(v)) as [string, string][]).toString();
    return api<{ items: IntegrationCall[] }>(`/integrations/calls${q ? `?${q}` : ''}`);
  },
  replayIntegrationCall: (id: string) => api<void>(`/integrations/calls/${id}/replay`, { method: 'POST' }),
  createDepartment: (body: { siteId: string; nameEn: string; nameAr: string; managerUserId: string | null }) =>
    api<{ id: string }>('/departments', { method: 'POST', body }),
  updateDepartment: (id: string, body: { nameEn?: string; nameAr?: string; siteId?: string; managerUserId?: string | null }) =>
    api<void>(`/departments/${id}`, { method: 'PATCH', body }),
  delegations: () => api<{ items: Delegation[] }>('/delegations'),
  documents: (params: URLSearchParams, activeSite: string) =>
    api<Paged<DocumentListItem>>(`/documents?${params.toString()}`, { siteId: siteOf(activeSite) }),
  inbox: (params: URLSearchParams, activeSite: string) => api<Paged<DocumentListItem>>(`/inbox?${params.toString()}`, { siteId: siteOf(activeSite) }),
  detail: (id: string) => api<DocumentDetail>(`/documents/${id}`),
  documentOpens: (id: string) => api<{ items: OpenReceipt[] }>(`/documents/${id}/opens`),
  // The account's signatures: several may be kept, exactly one is active, and approvals carry
  // the active one. GET /me/signature (the active signature's image) stays the read every
  // approval surface uses; the collection below is how the person manages the set.
  mySignatures: () => api<{ items: MySignature[] }>('/me/signatures'),
  addMySignature: (body: { mime: 'image/png'; data: string; label?: string; activate?: boolean }) =>
    api<MySignature>('/me/signatures', { method: 'POST', body }),
  updateMySignature: (id: string, body: { label?: string; signature?: { mime: 'image/png'; data: string } }) =>
    api<MySignature>(`/me/signatures/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  activateMySignature: (id: string) => api<MySignature>(`/me/signatures/${encodeURIComponent(id)}/activate`, { method: 'POST', body: {} }),
  removeMySignature: (id: string) => api<void>(`/me/signatures/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  attachments: (id: string) => api<{ items: AttachmentItem[] }>(`/documents/${id}/attachments`),
  messages: (id: string) => api<{ items: ChatMessage[] }>(`/documents/${id}/messages`),
  // The month buckets are the viewer's months, so the zone travels with the request.
  dashboard: (params: URLSearchParams, activeSite: string) => {
    const withZone = new URLSearchParams(params);
    if (!withZone.has('tz')) withZone.set('tz', Intl.DateTimeFormat().resolvedOptions().timeZone);
    return api<DashboardSummary>(`/dashboards/summary?${withZone.toString()}`, { siteId: siteOf(activeSite) });
  },
  notifications: (params: URLSearchParams) => api<Paged<NotificationItem> & { unread: number }>(`/notifications?${params.toString()}`),
  dmList: () => api<{ items: DmConversation[]; unreadTotal: number }>('/dm/conversations'),
  dmContacts: () => api<{ items: DmContact[] }>('/dm/contacts'),
  dmOpen: (userId: string, documentId?: string) => api<{ id: string; reused: boolean }>('/dm/conversations', { method: 'POST', body: { userId, ...(documentId ? { documentId } : {}) } }),
  dmMessages: (id: string) => api<{ items: DmMessage[] }>(`/dm/conversations/${id}/messages`),
  dmSend: (id: string, body: string) => api<DmMessage>(`/dm/conversations/${id}/messages`, { method: 'POST', body: { body } }),
  dmRead: (id: string) => api<void>(`/dm/conversations/${id}/read`, { method: 'POST', body: {} }),
  savedFilters: () => api<{ items: SavedFilter[] }>('/saved-filters'),
  savedFilterCreate: (name: string, params: SavedFilter['params']) => api<SavedFilter>('/saved-filters', { method: 'POST', body: { name, params } }),
  savedFilterUpdate: (id: string, body: { name?: string; params?: SavedFilter['params'] }) =>
    api<SavedFilter>(`/saved-filters/${id}`, { method: 'PATCH', body }),
  savedFilterShare: (id: string, body: { subjectKind: 'user' | 'role' | 'site'; userId?: string; role?: string; siteId?: string }) =>
    api<SavedFilter>(`/saved-filters/${id}/shares`, { method: 'POST', body }),
  savedFilterUnshare: (id: string, shareId: string) => api<SavedFilter>(`/saved-filters/${id}/shares/${shareId}`, { method: 'DELETE' }),
  savedFilterRemove: (id: string) => api<void>(`/saved-filters/${id}`, { method: 'DELETE' }),
  auditLog: (params: URLSearchParams) => api<Paged<AuditEntry>>(`/audit-log?${params.toString()}`),
  adminDocTypes: () => api<{ items: AdminDocType[] }>('/admin/document-types'),
  /** The types this account may raise, with their own names: a filter never carries a fixed code list. */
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
  notificationPrefs: () => api<{ muted: string[] }>('/notification-prefs'),
  setNotificationPref: (event: string, muted: boolean) => api<void>('/notification-prefs', { method: 'PUT', body: { event, muted } }),
  /** Outside-app push: which channels this installation can send on, and the Web Push public key. */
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
  trackingStuck: (hours: number, siteId?: string) => api<{ items: StuckDocument[] }>(`/tracking/stuck?hours=${hours}${siteId ? `&siteId=${siteId}` : ''}`),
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
    uploadFile<{ created: number; duplicates: number; failed: number; rows: { file: string; status: string; error?: string }[] }>('/archive/import', file, fields),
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
    api<{ versionId: string; versionNo: number; issues: { code: string; nodeId?: string; detail?: string }[] }>(`/automation/workflows/${id}/definition`, { method: 'PUT', body: { definition } }),
  // The version saved a moment ago, named explicitly: what gets published is the board the person
  // was looking at, not whatever happens to be the latest row by the time the call lands.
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
