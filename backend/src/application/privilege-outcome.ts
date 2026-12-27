import type pg from 'pg';
import { conflict } from '../shared/errors.js';
import type { Classification } from '../domain/privilege-change/classify.js';
import type { PrivilegeChangeService } from './privilege-change-service.js';

/** How a gated write answered: it landed, or it waits for a checker. */
export const PrivilegeOutcomeStatus = {
  Applied: 'applied',
  Pending: 'pending',
} as const;
export type PrivilegeOutcomeStatus =
  (typeof PrivilegeOutcomeStatus)[keyof typeof PrivilegeOutcomeStatus];

/** The 202 answer every gated surface gives when a change waits for a checker. */
export interface PendingPrivilegeOutcome {
  status: typeof PrivilegeOutcomeStatus.Pending;
  privilegeChangeRequestId: string;
  classification: Classification['classification'];
  reasons: readonly string[];
  selfBenefit: boolean;
  lockoutRisk: boolean;
  /** The judged diff the maker is shown while it waits (web/mobile PendingOutcome). */
  diff: Classification['diff'];
}

export const pendingOutcome = (id: string, c: Classification): PendingPrivilegeOutcome => ({
  status: PrivilegeOutcomeStatus.Pending,
  privilegeChangeRequestId: id,
  classification: c.classification,
  reasons: c.reasons,
  selfBenefit: c.selfBenefit,
  lockoutRisk: c.lockoutRisk,
  diff: c.diff,
});

export const isPendingOutcome = (x: unknown): x is PendingPrivilegeOutcome =>
  typeof x === 'object' && x !== null && 'privilegeChangeRequestId' in x;

/** Fail closed: a surface wired without the maker-checker service applies no expansion. */
export function requirePrivilege(privilege: PrivilegeChangeService | undefined): PrivilegeChangeService {
  if (!privilege) throw conflict('Privilege changes are not wired in this installation');
  return privilege;
}

/**
 * Dry-run an apply inside a savepoint and roll it back, so the change can be
 * classified on what it would actually do (defaults restored, out-of-scope
 * grants preserved, skipped entries) before anything is proposed or applied.
 * A validation refusal rolls back and rethrows, exactly as the apply would.
 */
export async function dryRun<T>(tx: pg.PoolClient, fn: () => Promise<T>): Promise<T> {
  await tx.query('SAVEPOINT privilege_dry_run');
  try {
    const result = await fn();
    await tx.query('ROLLBACK TO SAVEPOINT privilege_dry_run');
    await tx.query('RELEASE SAVEPOINT privilege_dry_run');
    return result;
  } catch (e) {
    await tx.query('ROLLBACK TO SAVEPOINT privilege_dry_run');
    await tx.query('RELEASE SAVEPOINT privilege_dry_run');
    throw e;
  }
}

/** Two classifications of one change (for example file vs dry-run): pending if either waits. */
export function mergeClassifications(a: Classification, b: Classification): Classification {
  const rank = { unclassifiable: 3, expansion: 2, restrictive: 1, neutral: 0 } as const;
  const classification = rank[a.classification] >= rank[b.classification] ? a.classification : b.classification;
  const lockoutRisk = a.lockoutRisk || b.lockoutRisk;
  return {
    decision: classification === 'expansion' || classification === 'unclassifiable' || lockoutRisk ? 'pending' : 'immediate',
    classification,
    reasons: [...new Set([...a.reasons, ...b.reasons])],
    diff: [...a.diff, ...b.diff],
    selfBenefit: a.selfBenefit || b.selfBenefit,
    beneficiaryUserIds: [...new Set([...a.beneficiaryUserIds, ...b.beneficiaryUserIds])],
    lockoutRisk,
  };
}
