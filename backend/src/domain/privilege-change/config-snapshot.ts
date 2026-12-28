import type { RoleSnapshot } from './types.js';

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
  /**
   * Departments with their manager by email (#59). Absent: the shape
   * predates managers travelling. A department without managerEmail
   * (an older file) leaves the assignment alone; null clears it.
   */
  readonly departments?: readonly { readonly siteCode: string; readonly nameEn: string;
    readonly managerEmail?: string | null }[];
  /**
   * Role definitions (#59), when the file carries them. Absent means the
   * file leaves the catalogue alone (older files), never that roles vanish.
   */
  readonly roles?: readonly (RoleSnapshot & { readonly isDefault: boolean })[];
  /** Paper rights (#59) by email and factory codes. Absent: older file, rights left alone. */
  readonly paperPermissions?: readonly { readonly email: string; readonly permission: string;
    readonly siteCode: string; readonly counterpartSiteCode: string | null }[];
  /** Live manual delegations (#59) by email and type codes. Absent: older file, left alone. */
  readonly delegations?: readonly { readonly delegatorEmail: string; readonly delegateEmail: string;
    readonly startsAt: string; readonly endsAt: string; readonly typeCodes: readonly string[] | null }[];
  /** Manual access rules (#59) in file shape. Absent: older file, rules left alone. */
  readonly accessRules?: readonly { readonly code: string; readonly action: string;
    readonly subject: { readonly kind: string; readonly email: string | null; readonly roleCode: string | null;
      readonly department: { readonly siteCode: string; readonly nameEn: string } | null; readonly siteCode: string | null };
    readonly resource: { readonly kind: string; readonly siteCode: string | null; readonly typeCode: string | null;
      readonly department: { readonly siteCode: string; readonly nameEn: string } | null;
      readonly cycleCode: string | null; readonly stepNo: number | null; readonly name: string | null;
      readonly counterpartSiteCode: string | null };
    readonly condition: unknown; readonly effect: 'allow' | 'deny'; readonly hardDeny: boolean;
    readonly priority: number; readonly expiresAt: string | null; readonly note: string | null }[];
}

