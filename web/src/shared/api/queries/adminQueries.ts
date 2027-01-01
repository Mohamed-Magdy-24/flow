import { api } from '.././client';
import type { PersonProfile } from '../types';
import type { AccessRule, CycleCanvas, Delegation, Department, DocumentType, Integration, IntegrationCall, IntegrationDetail, IntegrationShare, IntegrationSource, NavArchivePaper, NavArchiveSource, NavModule, NavModuleRecord, PortalConnection, PortalPaper, SourceTestResult, PersonAccess, RuleActionOption, RuleBody, RuleHistoryEntry, Site, UserWithSites, WhyAnswer } from '.././types';

/** adminQueries — one domain slice of the queries object. */
export const adminQueries = {
  rules: () => api<{ rules: AccessRule[]; actions: RuleActionOption[] }>('/rules'), createRule: (body: RuleBody) => api<{ id: string; code: string }>('/rules', { method: 'POST', body }), updateRule: (id: string, body: RuleBody) => api<void>(`/rules/${id}`, { method: 'PATCH', body }), deleteRule: (id: string) => api<void>(`/rules/${id}`, { method: 'DELETE' }), ruleStages: () => api<{ items: { id: string; label: string; cycle: string; stepNo: number; roleCode: string; typeCodes: string[] }[] }>('/rules/stages'), ruleHistory: (code?: string) => api<{ entries: RuleHistoryEntry[] }>(`/rules/history${code ? `?code=${encodeURIComponent(code)}` : ''}`), rulesWhy: (params: { userId: string; documentId?: string; action?: string }) => { const q = new URLSearchParams(Object.entries(params).filter(([, v]) => Boolean(v)) as [string, string][]).toString(); return api<WhyAnswer>(`/rules/why?${q}`); }, rulesWhoPerson: (userId: string) => api<PersonAccess>(`/rules/who/person/${userId}`),
  types: () => api<{ items: DocumentType[] }>('/document-types'),
  sites: () => api<{ items: Site[] }>('/sites'),
  users: () => api<{ items: UserWithSites[] }>('/users'),
  departments: () => api<{ items: Department[] }>('/departments'),
  adminCycles: () => api<{ items: CycleCanvas[] }>('/admin/cycles'),
  integrations: () => api<{ items: Integration[] }>('/integrations'),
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
  addIntegrationEndpoint: (id: string, body: { direction: 'inbound' | 'outbound'; url: string | null; method: 'POST'; headers: {[key: string]: string}; bodyTemplate: string | null; timeoutMs: number; secret: string | null; cycleNodeId: string | null }) =>
    api<{ id: string; destination?: unknown }>(`/integrations/${id}/endpoints`, { method: 'POST', body }),
  issueIntegrationToken: (id: string, body: { label: string }) => api<{ token: string }>(`/integrations/${id}/tokens`, { method: 'POST', body }),
  addIntegrationMapping: (id: string, body: {
    targetKind: 'create_document' | 'change_status' | 'push_document';
    typeCode?: string | null;
    siteId?: string | null;
    statusCode?: string | null;
    createdByUserId?: string | null;
    idempotencyField?: string;
    requiredFields?: string[];
    fieldMap: {[key: string]: string};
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
      headers: {[key: string]: string}; secret: string | null;
      authMode: 'none' | 'bearer' | 'basic' | 'ntlm'; authUsername: string | null; authDomain: string | null;
      archiveTitleField: string | null; archiveDateField: string | null; archiveTypeField: string | null;
    },
  ) => api<{ id: string; warning: string | null; destination?: unknown }>(`/integrations/${id}/sources`, { method: 'POST', body }),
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
  navReachableModules: (integrationId: string, sourceId: string) =>
    api<{ ok: boolean; serviceUrl: string; modules: string[]; message: string | null }>(`/navision/modules/${integrationId}/${sourceId}/reachable`),
  navModuleRecords: (integrationId: string, sourceId: string, params: URLSearchParams) =>
    api<{ items: NavModuleRecord[]; total: number; truncated: boolean; keyField: string; entitySet: string; writable: boolean; latencyMs: number; page: number; pageSize: number }>(
      `/navision/modules/${integrationId}/${sourceId}/records?${params.toString()}`,
    ),
  navModuleWrite: (
    integrationId: string,
    sourceId: string,
    body: { action: 'create' | 'update' | 'delete'; key?: string; values?: {[key: string]: string} },
  ) => api<{ ok: boolean; status: number; body: string; latencyMs: number }>(`/navision/modules/${integrationId}/${sourceId}/records`, { method: 'POST', body }),
  portalConnections: () => api<{ items: PortalConnection[] }>('/portal/connections'),
  portalConnect: (body: { username: string; password: string }) =>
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
  personProfile: (id: string) => api<PersonProfile>(`/people/${id}`),
};
