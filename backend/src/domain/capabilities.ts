import { ACTION_ROLES } from './permissions.js';
import { ROLE, type RoleCode } from './roles.js';
import type { Principal } from './authorization.js';
import type { PaperFacts } from './rules/condition.js';
import { evaluateRules, type AccessDecision } from './rules/evaluate.js';
import { forbidden, type AppError } from '../shared/errors.js';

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
  area: 'documents' | 'files' | 'visibility' | 'reports' | 'communication' | 'admin' | 'archive' | 'tracking' | 'approvals' | 'users' | 'security' | 'delegations';
  /** Position roles that hold this capability by default. */
  roles: readonly RoleCode[];
  /** What it covers, for the admin surface. */
  description: string;
  /** True when a server check reads this capability today, so a per-user override takes effect. */
  enforced: boolean;
  /** Held by every signed-in account unless an override denies it (access to the document still applies). */
  everyone?: boolean;
}

const FINANCE_LEADERSHIP = [ROLE.CFO, ROLE.GM] as const;



export const CAPABILITIES: readonly Capability[] = [
  // Document work
  { key: 'documents.create', area: 'documents', roles: [], description: 'Create documents of the types granted on the access screen, in the factories granted there.', enforced: true, everyone: true },
  { key: 'documents.approve', area: 'documents', roles: [], description: 'Act on approval steps whose role the account holds (approve, return, mark received).', enforced: true, everyone: true },
  { key: 'documents.pay', area: 'documents', roles: ACTION_ROLES.pay, description: 'Record payment on an approved document.', enforced: true },
  { key: 'documents.purchase', area: 'documents', roles: ACTION_ROLES.purchase, description: 'Close a purchase requisition that is at purchasing.', enforced: true },
  { key: 'documents.relay', area: 'documents', roles: [ROLE.ACCOUNTS_ADMIN], description: 'Relay a paper that came back to the accounts office.', enforced: true },
  { key: 'documents.cancel', area: 'documents', roles: ACTION_ROLES.cancel, description: 'Cancel a document that is in review.', enforced: true },
  { key: 'documents.exportPdf', area: 'documents', roles: [], description: 'Export a document the account can see as PDF.', enforced: true, everyone: true },
  { key: 'documents.etaInvoice', area: 'documents', roles: [], description: 'Enter the receiver and the line items of an e-invoice on a paper, and read the ETA document built from it.', enforced: true, everyone: true },
  { key: 'documents.etaSubmit', area: 'documents', roles: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR, ROLE.FINANCE_MANAGER, ROLE.ACCOUNTS_MANAGER], description: 'Sign an e-invoice through the signing bridge and submit it to the Egyptian Tax Authority.', enforced: true },
  // Opened receipts: the GM, the CFO and the finance team leave a receipt when they open a paper
  { key: 'documents.openReceipts', area: 'documents', roles: [ROLE.FINANCE_MANAGER, ROLE.ACCOUNTS_MANAGER, ROLE.ACCOUNTS_ADMIN, ROLE.ACCOUNTS_SUPERVISOR, ROLE.ACCOUNTANT, ROLE.CFO, ROLE.GM], description: 'Leave a receipt when opening a paper, and see who else opened it and when: the GM, the CFO and the finance team read each other\u2019s receipts.', enforced: true },
  // Files
  { key: 'files.upload', area: 'files', roles: [], description: 'Attach files to a document the account can edit.', enforced: true, everyone: true },
  { key: 'files.download', area: 'files', roles: [], description: 'Download attachments from documents the account can see.', enforced: true, everyone: true },
  // Visibility
  { key: 'visibility.otherFactories', area: 'visibility', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM], description: 'See documents and dashboards across factories the account is not assigned to.', enforced: true },
  { key: 'visibility.pipeline', area: 'visibility', roles: [], description: 'See the pipeline of documents waiting for the account\u2019s approval roles.', enforced: true, everyone: true },
  // Reports
  { key: 'reports.dashboards', area: 'reports', roles: ACTION_ROLES.dashboards, description: 'Open the dashboards.', enforced: true },
  { key: 'reports.export', area: 'reports', roles: ACTION_ROLES.dashboards, description: 'Download document lists and reports (CSV export).', enforced: true, everyone: true },
  // Communication
  { key: 'communication.chat', area: 'communication', roles: [], description: 'Chat on documents the account can see.', enforced: true, everyone: true },
  { key: 'communication.dm', area: 'communication', roles: [], description: 'Direct-message managers and admins.', enforced: true, everyone: true },
  { key: 'communication.dmAnyone', area: 'communication', roles: [ROLE.SYSTEM_ADMIN, ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.ACCOUNTS_ADMIN, ROLE.FINANCE_MANAGER, ROLE.DEPT_MANAGER, ROLE.FACTORY_MANAGER, ROLE.PURCHASING_MANAGER], description: 'Start a direct conversation with anyone in scope, not only managers and admins.', enforced: true },
  { key: 'communication.dmCrossSite', area: 'communication', roles: [ROLE.SYSTEM_ADMIN, ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM], description: 'Direct-message people in factories the account is not assigned to.', enforced: true },
  { key: 'communication.moderate', area: 'communication', roles: [ROLE.ACCOUNTS_ADMIN, ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM], description: 'Hide chat messages.', enforced: true },
  // Admin
  { key: 'admin.access', area: 'admin', roles: ACTION_ROLES.manageAccess, description: 'Grant document types, factories and department to accounts.', enforced: true },
  { key: 'admin.userRoles', area: 'admin', roles: ACTION_ROLES.manageUserRoles, description: 'Create accounts and assign position roles (never CFO or GM).', enforced: true },
  { key: 'admin.factories', area: 'admin', roles: ACTION_ROLES.manageSites, description: 'Create and edit factories.', enforced: true },
  { key: 'admin.documentTypes', area: 'admin', roles: ACTION_ROLES.manageDocuments, description: 'Define document types, fields, attachment rules and approval cycles.', enforced: true },
  { key: 'admin.budgets', area: 'admin', roles: ACTION_ROLES.budgets, description: 'Set the amount each department may spend per document type in a fiscal year.', enforced: true },
  { key: 'admin.delegations', area: 'admin', roles: ACTION_ROLES.manageDelegations, description: 'Set up delegations for other people.', enforced: true },
  { key: 'admin.audit', area: 'admin', roles: ACTION_ROLES.viewAudit, description: 'Read the audit log.', enforced: true },
  // Paper tracking: where each document is, who holds it, who is holding too many
  { key: 'tracking.view', area: 'tracking', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.SYSTEM_ADMIN, ROLE.ACCOUNTS_ADMIN, ROLE.ACCOUNTS_MANAGER, ROLE.FINANCE_MANAGER], description: 'See where a document is now and who holds it, the stuck-documents list and the per-person paper load, for the factories you can see.', enforced: true },
  { key: 'tracking.paper', area: 'tracking', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.SYSTEM_ADMIN, ROLE.ACCOUNTS_ADMIN, ROLE.ACCOUNTS_MANAGER, ROLE.FINANCE_MANAGER], description: 'Record who holds the paper original of a document and where it is kept (needs tracking.view to see it).', enforced: true },
  // Archive
  { key: 'archive.view', area: 'archive', roles: [ROLE.ACCOUNTS_ADMIN, ROLE.ACCOUNTANT, ROLE.ACCOUNTS_SUPERVISOR, ROLE.ACCOUNTS_MANAGER, ROLE.FINANCE_MANAGER, ROLE.TREASURY_MANAGER, ROLE.TREASURY_OFFICER, ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.SYSTEM_ADMIN], description: 'Search and open archived legacy files, per factory.', enforced: true },
  { key: 'archive.upload', area: 'archive', roles: [ROLE.ACCOUNTS_ADMIN, ROLE.FINANCE_MANAGER, ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.SYSTEM_ADMIN], description: 'Upload legacy files into the archive, per factory.', enforced: true },
  { key: 'archive.crossSearch', area: 'archive', roles: [ROLE.ACCOUNTS_ADMIN, ROLE.FINANCE_MANAGER, ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.SYSTEM_ADMIN], description: 'Find archive records by the number, supplier or summary of the live documents linked to them (only documents in factories you can see).', enforced: true },
  { key: 'archive.delete', area: 'archive', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.SYSTEM_ADMIN], description: 'Remove an archive record (soft delete).', enforced: true },
  { key: 'archive.manage', area: 'archive', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM], description: 'Set after how many days approved documents are archived, and archive a document now.', enforced: true },
{ key: 'departments.viewOwn', area: 'visibility', roles: [], description: 'See the documents of the department the account manages.', enforced: true, everyone: true },
  { key: 'departments.viewSpecific', area: 'visibility', roles: [ROLE.DEPT_MANAGER], description: 'See the documents of specific other departments in the account\u2019s factories (granted department by department).', enforced: true },
  { key: 'departments.viewAll', area: 'visibility', roles: [ROLE.FACTORY_MANAGER, ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR], description: 'See every department\u2019s documents in the account\u2019s factories.', enforced: true },
  // Reports, one by one: view, download, and hiding one report from one person
  { key: 'reports.view.summary', area: 'reports', roles: ACTION_ROLES.dashboards, everyone: true, description: 'Open the summary dashboard report.', enforced: true },
  { key: 'reports.download.summary', area: 'reports', roles: ACTION_ROLES.dashboards, everyone: true, description: 'Download the summary report as CSV.', enforced: true },
  // Names on a document
  { key: 'documents.viewCreator', area: 'documents', roles: [], description: 'See who created a document.', enforced: true, everyone: true },
  { key: 'documents.viewHandlers', area: 'documents', roles: [], description: 'See who handled each step of a document.', enforced: true, everyone: true },
  // Document actions, separately grantable
  { key: 'documents.editAfterSubmit', area: 'documents', roles: [], description: 'Edit the content of a document while it is in review. Nobody holds it by default: it is a controlled exception, granted to one person and recorded.', enforced: true },
  { key: 'documents.deleteDraft', area: 'documents', roles: [], everyone: true, description: 'Delete your own draft documents.', enforced: true },
  { key: 'documents.createOnBehalf', area: 'documents', roles: [ROLE.DEPT_MANAGER, ROLE.FACTORY_MANAGER, ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR], description: 'Create a document in another person\u2019s name (recorded in the audit log).', enforced: true },
  { key: 'documents.forward', area: 'documents', roles: [], everyone: true, description: 'Share a document with one person in scope for viewing.', enforced: true },
  { key: 'files.downloadBulk', area: 'files', roles: [ROLE.DEPT_MANAGER, ROLE.FACTORY_MANAGER, ROLE.FINANCE_MANAGER, ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR], description: 'Download all attachments of a document in one file.', enforced: true },
  // Approvals
  // A hand-over is a right, not a default: a stage's own holders hand their stage on without it (the
  // route asks that question of the paper), and everyone else needs the right to move a stage that is
  // not theirs. Granted to administrators by default, and to anyone the access screen grants it to.
  { key: 'approvals.reassign', area: 'approvals', roles: [ROLE.ADMINISTRATOR], description: 'Assign the current step of a document to another person who holds the step\u2019s role.', enforced: true },
  { key: 'approvals.bulkApprove', area: 'approvals', everyone: true, roles: [], description: 'Approve several documents in one action (every document still checks the account\u2019s own rights).', enforced: true },
  // Archive
  { key: 'archive.download', area: 'archive', everyone: true, roles: [ROLE.ACCOUNTS_ADMIN, ROLE.ACCOUNTANT, ROLE.ACCOUNTS_SUPERVISOR, ROLE.ACCOUNTS_MANAGER, ROLE.FINANCE_MANAGER, ROLE.TREASURY_MANAGER, ROLE.TREASURY_OFFICER, ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.SYSTEM_ADMIN], description: 'Download archive files (separate from viewing them).', enforced: true },
  // Paper tracking
  { key: 'tracking.transfer', area: 'tracking', roles: [], everyone: true, description: 'Hand the paper original of a document to another person, recorded in the trail.', enforced: true },
  { key: 'tracking.crossSite', area: 'tracking', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM], description: 'Track paper in factories the account is not assigned to.', enforced: true },
  { key: 'tracking.reminders', area: 'tracking', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.SYSTEM_ADMIN, ROLE.ACCOUNTS_ADMIN, ROLE.ACCOUNTS_MANAGER, ROLE.FINANCE_MANAGER], description: 'Send a reminder to the current holders of a document.', enforced: true },
  // Users and security
  { key: 'users.viewDirectory', area: 'users', roles: [], description: 'See the staff directory (name, Flow ID, photo).', enforced: true, everyone: true },
  { key: 'sites.viewDirectory', area: 'visibility', roles: [], description: 'See the list of factories the account can access.', enforced: true, everyone: true },
  { key: 'users.suspend', area: 'users', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM], description: 'Suspend or reactivate an account.', enforced: true },
  { key: 'users.delete', area: 'users', roles: ACTION_ROLES.deleteUsers, description: 'Delete an account, end its sessions and free its role claims.', enforced: true },
  { key: 'users.resetPassword', area: 'users', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.SYSTEM_ADMIN], description: 'Reset another person\u2019s password (ends their sessions).', enforced: true },
  { key: 'security.sessions', area: 'security', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.SYSTEM_ADMIN], description: 'End another person\u2019s signed-in sessions.', enforced: true },
  { key: 'security.resetTwoFactor', area: 'security', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM, ROLE.SYSTEM_ADMIN], description: 'Clear another person\u2019s two-factor authentication when they lose their authenticator (ends their sessions).', enforced: true },
  { key: 'security.ownAudit', area: 'security', roles: [], description: 'Read the audit entries for the account\u2019s own actions.', enforced: true, everyone: true },
  { key: 'security.breakGlass', area: 'security', roles: [ROLE.CFO, ROLE.ADMINISTRATOR], description: 'Emergency access to one document outside the account\u2019s scope, with a mandatory reason, a prominent audit entry and an instant notice to the CFO and GM.', enforced: true },
  // Communication and delegations
  { key: 'communication.announce', area: 'communication', roles: [ROLE.CFO, ROLE.ADMINISTRATOR, ROLE.GM], description: 'Send an announcement to a whole factory or the whole company.', enforced: true },
  { key: 'delegations.selfRequest', area: 'delegations', roles: [], description: 'Ask for a delegation to be set up (an approver still creates it).', enforced: true, everyone: true },
  // Per-person monitoring and moving the whole configuration between installations
  { key: 'reports.monitoring', area: 'reports', roles: [ROLE.FINANCE_MANAGER, ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR], description: 'See what each person raised, withdrew, spent and bought, read from the documents themselves.', enforced: true },
  // The rules screen is itself a permission: reading it, and changing what it says.
  { key: 'access.rules.view', area: 'admin', roles: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR], description: 'Open the rules screen, the why panel and the who-can-do-what views.', enforced: true },
  { key: 'access.rules.manage', area: 'admin', roles: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR], description: 'Create, edit, disable and order rules, and read the change log.', enforced: true },
  { key: 'admin.integrations', area: 'admin', roles: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR], description: 'Configure company integrations: endpoints, webhook tokens and mappings, and replay failed calls.', enforced: true },
  { key: 'integrations.ownAccount', area: 'admin', roles: [], everyone: true, description: 'Link your own external account (for example your NAV user) to a factory you can access, one connection per factory, and use it yourself; it cannot be shared.', enforced: true },
  { key: 'admin.automations', area: 'admin', roles: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR], description: 'Configure automations: the workflows, their versions and webhook tokens, and replay or cancel a run.', enforced: true },
  { key: 'admin.eta', area: 'admin', roles: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR], description: 'Enter a factory’s ETA identity, its client id and secret, and the tax codes and rates it charges.', enforced: true },
  { key: 'admin.configTransfer', area: 'admin', roles: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR], description: 'Export the whole configuration as a file and import one back (types, cycles, accounts and their grants, factories, budgets).', enforced: true },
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

/**
 * The decision behind a capability check, with the rules that produced it, so a refusal can name
 * the rule that refused and a screen can say why.
 */
export function capabilityDecision(
  p: Principal,
  key: string,
  siteId?: string,
  now = new Date().toISOString(),
  paper?: PaperFacts | null,
): AccessDecision {
  // The paper travels with the question when there is one: a rule about a type, an amount or a stage
  // can only decide if the request carries them. A capability that is about a screen passes none.
  return evaluateRules(
    p,
    {
      action: key,
      resource: siteId === undefined && !paper ? {} : { siteId: siteId ?? paper?.siteId ?? null, ...(paper ? { documentTypeId: paper.documentTypeId, paperId: paper.id } : {}) },
      ...(paper ? { paper } : {}),
      now,
    },
    p.rules,
  );
}

/**
 * Does the principal hold the capability? The single check every endpoint uses.
 * It reads the rules on the account: a rule on the person beats a rule on a role, and a rule
 * scoped to one factory covers that factory only. Without a siteId only the rules that name no
 * factory are read, so a grant for one factory never answers a question about the whole company.
 */
export function can(p: Principal, key: CapabilityKey, siteId?: string, paper?: PaperFacts | null): boolean {
  return capabilityDecision(p, key, siteId, undefined, paper).allowed;
}

/**
 * Does the principal hold a capability on one paper type? The type's creator roles and a grant made
 * to the person are both written as rules on that type, so this is the same question can() asks,
 * with the type named.
 */
export function canOnDocumentType(p: Principal, key: string, documentTypeId: string): boolean {
  const decision = evaluateRules(p, { action: key, resource: { documentTypeId }, now: new Date().toISOString() }, p.rules);
  // A grant on a paper type is a rule that names the type. An allow for the action in general is not
  // a grant on any type, so the rule that decided has to be the one about this type.
  return decision.allowed && decision.decidedBy?.resource.kind === 'documentType';
}

/**
 * Does the principal hold an action on one stage of a cycle? The stage's role is a rule on the stage,
 * so this is the same question can() asks with the stage named. Only a rule that names the stage
 * counts: an allow for the action in general is not a grant on any stage.
 */
/** The decision itself, so a refusal can name the rule that made it. */
export function stageDecision(
  p: Principal,
  key: string,
  stepId: string,
  paper: { siteId: string; documentTypeId: string; id: string; departmentId: string | null; status: string; creatorId: string; amount: number | null; stepNo: number | null },
): ReturnType<typeof evaluateRules> {
  return evaluateRules(
    p,
    {
      action: key,
      resource: { stepId, siteId: paper.siteId, documentTypeId: paper.documentTypeId, paperId: paper.id },
      paper,
      now: new Date().toISOString(),
    },
    p.rules,
  );
}

export function canOnStage(
  p: Principal,
  key: string,
  stepId: string,
  paper: { siteId: string; documentTypeId: string; id: string; departmentId: string | null; status: string; creatorId: string; amount: number | null; stepNo: number | null },
): boolean {
  // The stage is what the action is on, but the paper has to travel with the question: a rule about
  // a document type, or a condition on the amount, can only decide if the request carries them.
  const decision = evaluateRules(
    p,
    {
      action: key,
      resource: { stepId, siteId: paper.siteId, documentTypeId: paper.documentTypeId, paperId: paper.id },
      paper,
      now: new Date().toISOString(),
    },
    p.rules,
  );
  // The deciding rule has to be about this stage or something narrower than the action in general:
  // an allow for the action alone is not a grant on any stage.
  return decision.allowed && (decision.decidedBy?.resource.kind === 'step' || decision.decidedBy?.resource.kind === 'documentType' || decision.decidedBy?.resource.kind === 'paper');
}

/**
 * The refusal for a capability the account does not hold, carrying the code of the rule that refused
 * it (or no code when no rule allowed it at all), so the person is told which rule stopped them.
 */
export function capabilityRefusal(p: Principal, key: string, message: string, siteId?: string, paper?: PaperFacts | null): AppError {
  const decision = capabilityDecision(p, key, siteId, undefined, paper);
  return forbidden(message, decision.decidedBy?.code, decision.reason);
}

/** The UI's action names mapped to the capability that decides them. */
export const ACTION_CAPABILITY: Readonly<Record<string, CapabilityKey>> = {
  pay: 'documents.pay', purchase: 'documents.purchase', cancel: 'documents.cancel', viewAudit: 'admin.audit',
  dashboards: 'reports.dashboards', manageSites: 'admin.factories', manageUserRoles: 'admin.userRoles',
  manageDocuments: 'admin.documentTypes', manageAccess: 'admin.access', manageDelegations: 'admin.delegations', budgets: 'admin.budgets',
  monitoring: 'reports.monitoring', rulesView: 'access.rules.view', rulesManage: 'access.rules.manage', configTransfer: 'admin.configTransfer', tracking: 'tracking.view', trackingPaper: 'tracking.paper', archive: 'archive.view', archiveUpload: 'archive.upload', archiveDelete: 'archive.delete', archiveCrossSearch: 'archive.crossSearch', archiveManage: 'archive.manage',
  etaSettings: 'admin.eta', etaInvoice: 'documents.etaInvoice', etaSubmit: 'documents.etaSubmit',
};
