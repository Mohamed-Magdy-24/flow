import { conflict, invalid } from '../shared/errors.js';
import { ROLE, type ClaimScopeKind } from './roles.js';

/**
 * Critical roles one account can hold at a time. Which roles are critical, and at what scope,
 * is catalogue data (roles.claim_scope, migration 091); this module only turns a role's scope
 * kind plus the grant context into the claim to write. A role is claimed at sign-up or through
 * an admin grant, and freed when the role is removed or the account is deleted. The shape-based
 * partial unique indexes from migration 091 are the race-safe lock.
 */

export type ClaimScope = { siteId?: undefined; departmentId?: undefined } | { siteId: string; departmentId?: undefined } | { siteId?: undefined; departmentId: string };

/** Where a role with this claim scope is claimed, or null when it needs no claim. */
export function claimScopeFor(kind: ClaimScopeKind, ctx: { siteId?: string | undefined; departmentId?: string | undefined }): ClaimScope | null {
  if (kind === 'global') return {};
  if (kind === 'factory') {
    if (!ctx.siteId) throw invalid('Pick a factory for this role', { siteId: 'required' });
    return { siteId: ctx.siteId };
  }
  if (kind === 'department') {
    if (!ctx.departmentId) throw invalid('Pick a department for this role', { departmentId: 'required' });
    return { departmentId: ctx.departmentId };
  }
  return null;
}

export function isClaimedScope(kind: ClaimScopeKind): boolean {
  return kind !== 'none';
}

/** The only role that asks for the one-time setup code at sign-up. */
export const SETUP_CODE_ROLE = ROLE.ADMINISTRATOR;

/** Thrown when a claim hits the unique index: somebody else got there first. */
export function roleTakenError(): ReturnType<typeof conflict> {
  // The client shows the reason code, not this sentence: the reader is told the role went to someone
  // else and what to do next, instead of being told the page was reloaded because a document changed.
  return conflict('This role has just been claimed by someone else', { roleCode: 'role_taken' });
}
