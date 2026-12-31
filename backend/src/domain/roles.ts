/**
 * Position roles are data, not code (migration 091). The catalogue lives in the roles table:
 * each row carries the semantics that used to be lists here — all-factories access, site-wide
 * view, top approver, administrator-only grant, sign-up offering, claim scope — and
 * role_capabilities carries each role's default capability bundle. An administrator creates
 * and edits roles from the settings screen; no role list is enumerated in code.
 *
 * What remains here is only the names of the system roles that individual checks refer to by
 * meaning (for example the Administrator who consumes the setup code, or the standard role a
 * new account falls back to). A check that means "any role with this property" reads the flag
 * from the catalogue instead of naming roles.
 */
export const ROLE = {
  STANDARD_USER: 'standard_user',
  DEPT_MANAGER: 'dept_manager',
  FACTORY_MANAGER: 'factory_manager',
  ACCOUNTS_ADMIN: 'accounts_admin',
  ACCOUNTANT: 'accountant',
  ACCOUNTS_SUPERVISOR: 'accounts_supervisor',
  ACCOUNTS_MANAGER: 'accounts_manager',
  FINANCE_MANAGER: 'finance_manager',
  TREASURY_MANAGER: 'treasury_manager',
  TREASURY_OFFICER: 'treasury_officer',
  CFO: 'cfo',
  GM: 'gm',
  PURCHASING_MANAGER: 'purchasing_manager',
  PURCHASING_OFFICER: 'purchasing_officer',
  SYSTEM_ADMIN: 'system_admin',
  ADMINISTRATOR: 'administrator',
} as const;

/** A role code from the catalogue. Any code an administrator creates is a valid RoleCode. */
export type RoleCode = string;

/** Where a role is claimed: once for the company, once per factory, once per department, or freely held. */
export type ClaimScopeKind = 'none' | 'global' | 'factory' | 'department';

/** The catalogue semantics of one role, as stored on its roles row. */
export interface RoleFlags {
  /** Seeded by migration 091; cannot be deactivated and its code cannot change. */
  readonly isSystem: boolean;
  /** Inactive roles are not offered or assignable, and stop counting for their holders. */
  readonly active: boolean;
  /** Holders reach every factory, assigned or not. */
  readonly allSites: boolean;
  /** Holders see every document of the factories they can access. */
  readonly siteWideView: boolean;
  /** Holders approve at the top of any factory's chain. */
  readonly topApprover: boolean;
  /** Holders' own papers pass their cycle without an approval chain, and the pass is on the record. */
  readonly skipsApproval: boolean;
  /** Only an administrator (users.delete) may grant this role; lower admins cannot. */
  readonly adminGrantOnly: boolean;
  /** Offered on the sign-up form while its claim is free. */
  readonly signupOffered: boolean;
  /** The role a new account gets when none is named. At most one role carries it. */
  readonly isDefault: boolean;
  readonly claimScope: ClaimScopeKind;
}

/** One catalogue row: identity, names, flags and the default capability bundle. */
export interface RoleRecord extends RoleFlags {
  readonly id: string;
  readonly code: RoleCode;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly sortOrder: number;
  readonly capabilities: readonly string[];
  readonly holderCount: number;
}

/** The flags of the roles one account holds, folded together for the principal. */
export interface PrincipalRoleFlags {
  readonly allSites: boolean;
  readonly siteWideView: boolean;
  readonly topApprover: boolean;
  /** True when any role the account holds makes its own papers skip the approval chain. */
  readonly skipsApproval: boolean;
}

export const NO_ROLE_FLAGS: PrincipalRoleFlags = { allSites: false, siteWideView: false, topApprover: false, skipsApproval: false };
