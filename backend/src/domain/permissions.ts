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
} as const satisfies Record<string, readonly RoleCode[]>;

export type ActionName = keyof typeof ACTION_ROLES;

/** Roles that must never also record payment, so approval and payment stay separate. */
export const PAYMENT_BLOCKED_ROLES: readonly RoleCode[] = [ROLE.TREASURY_MANAGER];
