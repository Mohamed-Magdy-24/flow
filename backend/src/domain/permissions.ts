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
  /** Audit log is for CFO, GM and the Administrator. */
  viewAudit: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR],
  /** Dashboards are for finance head, CFO and GM only (requirements section 4). */
  dashboards: [ROLE.FINANCE_MANAGER, ROLE.CFO, ROLE.GM],
  /** Factories are managed by the CFO and the Administrator. */
  manageSites: [ROLE.CFO, ROLE.ADMINISTRATOR],
  /** User accounts and their roles: CFO, GM and the Administrator. Critical roles still follow the claim rules. */
  manageUserRoles: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR],
  /** Delegations can be set up for others by accounts admin, CFO and system admin. */
  manageDelegations: [ROLE.ACCOUNTS_ADMIN, ROLE.CFO, ROLE.SYSTEM_ADMIN],
  /** Document types, their approval cycles, fields and attachment rules: CFO and GM only. */
  manageDocuments: [ROLE.CFO, ROLE.GM],
  /** Give a new account its document permissions and factories: finance manager, CFO, GM. */
  manageAccess: [ROLE.FINANCE_MANAGER, ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR],
  /** Site-wide view across all factories (same roles as ALL_SITE_ROLES). */
  allSites: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR],
  /** Deleting accounts (which frees their role claims) is the Administrator alone. */
  deleteUsers: [ROLE.ADMINISTRATOR],
} as const satisfies Record<string, readonly RoleCode[]>;

/** Roles that must never also record payment, so approval and payment stay separate. */
export const PAYMENT_BLOCKED_ROLES: readonly RoleCode[] = [ROLE.TREASURY_MANAGER];
