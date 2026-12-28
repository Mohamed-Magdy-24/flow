import type { RoleCode } from './roles.js';
import { ROLE } from './roles.js';

/**
 * Central map of which roles may perform a site action. Used by the services
 * and exposed to the web app through /me so buttons and server checks cannot drift.
 */
export const ACTION_ROLES = {
  /** Recording the disbursement of an approved voucher: the treasury officer, the treasury manager or the CFO (FEATURES 39). */
  pay: [ROLE.TREASURY_OFFICER, ROLE.TREASURY_MANAGER, ROLE.CFO],
  budgets: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR],
  /** Purchasing closes a PR that is at purchasing. */
  purchase: [ROLE.PURCHASING_MANAGER, ROLE.CFO, ROLE.GM],
  /** Only CFO and GM may cancel a document that is in review. */
  cancel: [ROLE.CFO, ROLE.GM],
  /** Audit log is for CFO, GM and the Administrator. */
  viewAudit: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR],
  /** Dashboards are for finance head, CFO and GM only (requirements section 4). */
  dashboards: [ROLE.FINANCE_MANAGER, ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR],
  /** Factories are managed by the CFO and the Administrator. */
  manageSites: [ROLE.CFO, ROLE.ADMINISTRATOR],
  /** User accounts and their roles: CFO, GM and the Administrator. Critical roles still follow the claim rules. */
  manageUserRoles: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR],
  /** Delegations can be set up for others by accounts admin, CFO and system admin. */
  manageDelegations: [ROLE.ACCOUNTS_ADMIN, ROLE.CFO, ROLE.SYSTEM_ADMIN],
  /** Document types, their approval cycles, fields and attachment rules: CFO, GM and the Administrator,
      who is the person building a new installation and is told by the runbook to create exactly these. */
  manageDocuments: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR],
  /** Give a new account its document permissions and factories: finance manager, CFO, GM. */
  manageAccess: [ROLE.FINANCE_MANAGER, ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR],
  /** Site-wide view across all factories (the all_sites catalogue flag). */
  allSites: [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR],
  /** Deleting accounts (which frees their role claims) is the Administrator alone. */
  deleteUsers: [ROLE.ADMINISTRATOR],
} as const satisfies { [capability: string]: readonly RoleCode[] };
