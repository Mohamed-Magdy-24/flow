import type { Condition } from '../rules/condition.js';
import type { ResourceKind, RuleEffect, RuleResource, RuleSubject, SubjectKind } from '../rules/rule.js';

/**
 * Maker-checker (separation of duties) for privilege changes. Every surface that can widen
 * what an account may do is one "kind" here. The classifier is pure: it reads a before and
 * an after snapshot and answers whether the change may land at once or must wait for a
 * checker who is neither the maker nor a beneficiary.
 *
 * The rule, for every kind:
 *  - expansion (anybody gains anything, or a restriction is lifted) waits for a checker;
 *  - restrictive or neutral changes (access only narrows, or only labels move) land at once;
 *  - anything the classifier cannot prove restrictive waits — unclassifiable is pending,
 *    never immediate;
 *  - a mixed change waits as one atomic unit; the restrictive half is not split off.
 */
export type PrivilegeChangeKind =
  | 'rules'
  | 'role'
  | 'capability'
  | 'account-access'
  | 'paper-permissions'
  | 'access-request'
  | 'config-import';

export type ClassificationKind = 'expansion' | 'restrictive' | 'neutral' | 'unclassifiable';
export type DiffDirection = 'expansion' | 'restrictive' | 'neutral' | 'unknown';

export interface DiffEntry {
  readonly path: string;
  readonly before: unknown;
  readonly after: unknown;
  readonly direction: DiffDirection;
  readonly reason: string;
}

export interface Classification {
  /** 'pending' waits for a checker; 'immediate' may be applied by the maker alone. */
  readonly decision: 'pending' | 'immediate';
  readonly classification: ClassificationKind;
  readonly reasons: readonly string[];
  readonly diff: readonly DiffEntry[];
  /** The maker personally gains from the change (directly, or through a group they are in). */
  readonly selfBenefit: boolean;
  /** Accounts that directly gain, when the snapshot names them. Empty for group grants. */
  readonly beneficiaryUserIds: readonly string[];
  /** The change could leave nobody able to check privilege changes. Always pending. */
  readonly lockoutRisk: boolean;
}

/** Who is proposing, so self-benefit can be recognised through group subjects. */
export interface MakerContext {
  readonly makerId: string;
  readonly makerRoles?: readonly string[];
  readonly makerSiteIds?: readonly string[];
  readonly makerDepartmentId?: string | null;
  readonly makerEmail?: string | null;
  /**
   * Checker head-count around the change, when the caller can count it. A change that
   * takes the last checker away is a lockout whatever its direction.
   */
  readonly checkersBefore?: number;
  readonly checkersAfter?: number;
}

export interface RuleSnapshot {
  readonly subject: RuleSubject;
  readonly action: string;
  readonly resource: RuleResource;
  readonly condition: Condition | null;
  readonly effect: RuleEffect;
  readonly hardDeny: boolean;
  readonly priority: number;
  readonly expiresAt: string | null;
  readonly note?: string | null;
}

export interface RoleSnapshot {
  readonly code: string;
  readonly active: boolean;
  readonly allSites: boolean;
  readonly siteWideView: boolean;
  readonly topApprover: boolean;
  readonly adminGrantOnly: boolean;
  readonly signupOffered: boolean;
  readonly claimScope: 'none' | 'global' | 'factory' | 'department';
  readonly capabilities: readonly string[];
}

export interface CapabilityOverrideSnapshot {
  readonly key: string;
  readonly effect: 'allow' | 'deny';
  readonly siteId: string | null;
  readonly departmentId: string | null;
  readonly expiresAt: string | null;
}

export interface AccountAccessSnapshot {
  readonly roleCodes: readonly string[];
  readonly typeCodes: readonly string[];
  readonly siteIds: readonly string[];
  readonly departmentId: string | null;
}

export interface PaperGrantSnapshot {
  readonly permission: string;
  readonly siteId: string;
  readonly counterpartSiteId: string | null;
}

/** What was asked for, and what the approver would newly grant / take away, as additions. */
export interface AccessGrantSets {
  readonly roleCodes: readonly string[];
  readonly typeCodes: readonly string[];
  readonly siteIds: readonly string[];
  readonly capabilityKeys: readonly string[];
}

/**
 * The privilege-relevant projection of a configuration file. The full file carries form
 * schemas and budgets; only what can widen access is classified, and a shape the
 * projection cannot read is unclassifiable rather than waved through.
 */
export interface ConfigSnapshot {
  readonly accounts: readonly {
    readonly email: string;
    readonly roleCodes: readonly string[];
    readonly siteCodes: readonly string[];
    readonly typeCodes: readonly string[];
    readonly capabilities: readonly {
      readonly capability: string;
      readonly effect: 'allow' | 'deny';
      readonly siteCode: string | null;
      readonly department: { readonly siteCode: string; readonly nameEn: string } | null;
      readonly expiresAt: string | null;
    }[];
  }[];
  readonly documentTypes: readonly {
    readonly code: string;
    readonly enabled: boolean;
    readonly creatorRoles: readonly string[];
    readonly allowSelfPayment: boolean;
  }[];
  readonly cycles: readonly {
    readonly code: string;
    readonly steps: readonly {
      readonly stepNo: number;
      readonly roleCode: string | null;
      readonly assigneeEmail: string | null;
    }[];
  }[];
  readonly factories: readonly { readonly code: string; readonly active: boolean }[];
}

export type PrivilegeChangeInput =
  | (MakerContext & { readonly kind: 'rules'; readonly before: RuleSnapshot | null; readonly after: RuleSnapshot | null })
  | (MakerContext & { readonly kind: 'role'; readonly before: RoleSnapshot | null; readonly after: RoleSnapshot | null })
  | (MakerContext & {
      readonly kind: 'capability';
      readonly targetUserId: string;
      readonly before: readonly CapabilityOverrideSnapshot[];
      readonly after: readonly CapabilityOverrideSnapshot[];
    })
  | (MakerContext & {
      readonly kind: 'account-access';
      readonly targetUserId: string;
      readonly before: AccountAccessSnapshot;
      readonly after: AccountAccessSnapshot;
    })
  | (MakerContext & {
      readonly kind: 'paper-permissions';
      readonly targetUserId: string;
      readonly before: readonly PaperGrantSnapshot[];
      readonly after: readonly PaperGrantSnapshot[];
    })
  | (MakerContext & {
      readonly kind: 'access-request';
      readonly requesterId: string;
      readonly asked: AccessGrantSets;
      readonly grantedAdditions: AccessGrantSets;
      readonly removals?: Partial<AccessGrantSets>;
    })
  | (MakerContext & { readonly kind: 'config-import'; readonly before: unknown; readonly after: unknown });

export type { Condition, ResourceKind, RuleEffect, RuleResource, RuleSubject, SubjectKind };

/** Capabilities whose holders check privilege changes; losing the last holder is a lockout. */
export const CHECKER_CAPABILITIES: readonly string[] = [
  'access.rules.manage',
  'admin.userRoles',
  'admin.access',
  'admin.configTransfer',
];
