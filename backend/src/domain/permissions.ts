import type { RoleCode } from './roles.js';
import { ROLE } from './roles.js';

/**
 * Central map of which roles may perform a site action. Used by the services
 * and exposed to the web app through /me so buttons and server checks cannot drift.
 */
export const ACTION_ROLES = {
  /** Treasury officer records payment at stage 11 (after the treasury manager approved at stage 7). */
  pay: [ROLE.TREASURY_OFFICER],
  /** Purchasing closes a PR that is at purchasing. */
  purchase: [ROLE.PURCHASING_MANAGER, ROLE.CFO, ROLE.GM],
  /** Only CFO and GM may cancel a document that is in review. */
  cancel: [ROLE.CFO, ROLE.GM],
  /** Audit log is for CFO and GM. */
  viewAudit: [ROLE.CFO, ROLE.GM],
  /** Dashboards are for finance head, CFO and GM only (requirements section 4). */
  dashboards: [ROLE.FINANCE_MANAGER, ROLE.CFO, ROLE.GM],
  /** Factories are managed by the CFO only. */
  manageSites: [ROLE.CFO],
  /** User accounts and their roles: CFO and GM. Neither can grant the CFO or GM role itself. */
  manageUserRoles: [ROLE.CFO, ROLE.GM],
  /** Delegations can be set up for others by accounts admin, CFO and system admin. */
  manageDelegations: [ROLE.ACCOUNTS_ADMIN, ROLE.CFO, ROLE.SYSTEM_ADMIN],
  /** Document types, their approval cycles, fields and attachment rules: CFO and GM only. */
  manageDocuments: [ROLE.CFO, ROLE.GM],
  /** Give a new account its document permissions and factories: finance manager, CFO, GM. */
  manageAccess: [ROLE.FINANCE_MANAGER, ROLE.CFO, ROLE.GM],
  /** Site-wide view across all factories (same roles as ALL_SITE_ROLES). */
  allSites: [ROLE.CFO, ROLE.GM],
} as const satisfies Record<string, readonly RoleCode[]>;

export type ActionName = keyof typeof ACTION_ROLES;

/** Roles that must never also record payment, so approval and payment stay separate. */
export const PAYMENT_BLOCKED_ROLES: readonly RoleCode[] = [ROLE.TREASURY_MANAGER];
