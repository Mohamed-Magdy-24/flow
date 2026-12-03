import { ACTION_ROLES } from './permissions.js';
import { ROLE, type RoleCode } from './roles.js';
import type { Principal } from './authorization.js';

/**
 * The capability catalog: one entry per thing the system lets a person do.
 * Stage 1 of the permission layer names every capability and the position roles
 * that hold it by default. Stage 2 adds per-user allow/deny overrides on top.
 * Enforcement points read this catalog (through /me and the server-side checks)
 * so a capability cannot drift between the UI and the API.
 */
export interface Capability {
  /** Stable key, used in the API, the admin surface and (stage 2) the overrides table. */
  key: string;
  area: 'documents' | 'files' | 'visibility' | 'reports' | 'communication' | 'admin';
  /** Position roles that hold this capability by default. */
  roles: readonly RoleCode[];
  /** What it covers, for the admin surface. */
  description: string;
}

const FINANCE_LEADERSHIP = [ROLE.CFO, ROLE.GM] as const;

export const CAPABILITIES: readonly Capability[] = [
  // Document work
  { key: 'documents.create', area: 'documents', roles: [], description: 'Create documents of the types granted on the access screen, in the factories granted there.' },
  { key: 'documents.approve', area: 'documents', roles: [], description: 'Act on approval steps whose role the account holds (approve, return, mark received).' },
  { key: 'documents.pay', area: 'documents', roles: ACTION_ROLES.pay, description: 'Record payment on an approved document.' },
  { key: 'documents.purchase', area: 'documents', roles: ACTION_ROLES.purchase, description: 'Close a purchase requisition that is at purchasing.' },
  { key: 'documents.cancel', area: 'documents', roles: ACTION_ROLES.cancel, description: 'Cancel a document that is in review.' },
  { key: 'documents.exportPdf', area: 'documents', roles: [], description: 'Export a document the account can see as PDF.' },
  // Files
  { key: 'files.upload', area: 'files', roles: [], description: 'Attach files to a document the account can edit.' },
  { key: 'files.download', area: 'files', roles: [], description: 'Download attachments from documents the account can see.' },
  // Visibility
  { key: 'visibility.otherFactories', area: 'visibility', roles: [ROLE.CFO, ROLE.GM], description: 'See documents and dashboards across factories the account is not assigned to.' },
  { key: 'visibility.pipeline', area: 'visibility', roles: [], description: 'See the pipeline of documents waiting for the account\u2019s approval roles.' },
  // Reports
  { key: 'reports.dashboards', area: 'reports', roles: ACTION_ROLES.dashboards, description: 'Open the dashboards.' },
  { key: 'reports.export', area: 'reports', roles: ACTION_ROLES.dashboards, description: 'Download document lists and reports (CSV export).' },
  // Communication
  { key: 'communication.chat', area: 'communication', roles: [], description: 'Chat on documents the account can see.' },
  { key: 'communication.dm', area: 'communication', roles: [], description: 'Direct-message managers and admins.' },
  { key: 'communication.moderate', area: 'communication', roles: [ROLE.ACCOUNTS_ADMIN, ROLE.CFO, ROLE.GM], description: 'Hide chat messages.' },
  // Admin
  { key: 'admin.access', area: 'admin', roles: ACTION_ROLES.manageAccess, description: 'Grant document types, factories and department to accounts.' },
  { key: 'admin.userRoles', area: 'admin', roles: ACTION_ROLES.manageUserRoles, description: 'Create accounts and assign position roles (never CFO or GM).' },
  { key: 'admin.factories', area: 'admin', roles: ACTION_ROLES.manageSites, description: 'Create and edit factories.' },
  { key: 'admin.documentTypes', area: 'admin', roles: ACTION_ROLES.manageDocuments, description: 'Define document types, fields, attachment rules and approval cycles.' },
  { key: 'admin.delegations', area: 'admin', roles: ACTION_ROLES.manageDelegations, description: 'Set up delegations for other people.' },
  { key: 'admin.audit', area: 'admin', roles: ACTION_ROLES.viewAudit, description: 'Read the audit log.' },
] as const;

export type CapabilityKey = (typeof CAPABILITIES)[number]['key'];

export const capabilityMap: ReadonlyMap<string, Capability> = new Map(CAPABILITIES.map((c) => [c.key, c]));

/** The position roles that hold a capability by default; empty means it follows document access instead of a role. */
export function defaultRolesOf(key: CapabilityKey): readonly RoleCode[] {
  const c = capabilityMap.get(key);
  if (!c) throw new Error(`Unknown capability: ${key}`);
  return c.roles;
}

export { FINANCE_LEADERSHIP };

/** Does the principal hold the capability through a position role? The single check every endpoint uses. */
export function can(p: Principal, key: CapabilityKey): boolean {
  return defaultRolesOf(key).some((r) => p.roles.includes(r));
}
