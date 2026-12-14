import { conflict, invalid } from '../shared/errors.js';
import { ROLE, type RoleCode } from './roles.js';

/**
 * Critical roles one account can hold at a time. A role is claimed at sign-up or through an
 * admin grant, and freed when the role is removed or the account is deleted. The partial
 * unique indexes from migration 035 are the race-safe lock; this module is the only place
 * that knows which roles are claimed and at what scope.
 */

/** Claimed once for the whole company. */
export const GLOBAL_CLAIMED_ROLES: readonly RoleCode[] = [
  ROLE.CFO,
  ROLE.GM,
  ROLE.FINANCE_MANAGER,
  ROLE.TREASURY_MANAGER,
  ROLE.ACCOUNTS_MANAGER,
  ROLE.PURCHASING_MANAGER,
  ROLE.ADMINISTRATOR,
];

/** Claimed once per factory. */
export const FACTORY_CLAIMED_ROLE = ROLE.FACTORY_MANAGER;

/** Claimed once per department. */
export const DEPARTMENT_CLAIMED_ROLE = ROLE.DEPT_MANAGER;

export type ClaimScope = { siteId?: undefined; departmentId?: undefined } | { siteId: string; departmentId?: undefined } | { siteId?: undefined; departmentId: string };

/** Where a role is claimed, or null when the role is not critical and needs no claim. */
export function claimScopeFor(role: RoleCode, ctx: { siteId?: string | undefined; departmentId?: string | undefined }): ClaimScope | null {
  if ((GLOBAL_CLAIMED_ROLES as readonly string[]).includes(role)) return {};
  if (role === FACTORY_CLAIMED_ROLE) {
    if (!ctx.siteId) throw invalid('Pick a factory for the Factory Manager role', { siteId: 'required' });
    return { siteId: ctx.siteId };
  }
  if (role === DEPARTMENT_CLAIMED_ROLE) {
    if (!ctx.departmentId) throw invalid('Pick a department for the Department Manager role', { departmentId: 'required' });
    return { departmentId: ctx.departmentId };
  }
  return null;
}

export function isClaimedRole(role: string): boolean {
  return (GLOBAL_CLAIMED_ROLES as readonly string[]).includes(role) || role === FACTORY_CLAIMED_ROLE || role === DEPARTMENT_CLAIMED_ROLE;
}

/** The only role that asks for the one-time setup code at sign-up. */
export const SETUP_CODE_ROLE = ROLE.ADMINISTRATOR;

/** What the sign-up page may offer: the always-open standard account plus the critical roles. */
export const SIGNUP_ROLES: readonly RoleCode[] = [ROLE.STANDARD_USER, ...GLOBAL_CLAIMED_ROLES, FACTORY_CLAIMED_ROLE, DEPARTMENT_CLAIMED_ROLE];

/** Thrown when a claim hits the unique index: somebody else got there first. */
export function roleTakenError(): ReturnType<typeof conflict> {
  // The client shows the reason code, not this sentence: the reader is told the role went to someone
  // else and what to do next, instead of being told the page was reloaded because a document changed.
  return conflict('This role has just been claimed by someone else', { roleCode: 'role_taken' });
}
