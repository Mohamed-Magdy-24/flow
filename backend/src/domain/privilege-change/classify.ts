import { createHash } from 'node:crypto';
import { canonicalJson } from '../idempotency.js';
import { classifyConfigImport } from './config.js';
import { classifyAccessRequestDecision, classifyAccountAccessChange, classifyPaperPermissionChange } from './grants.js';
import { classifyCapabilityChange, classifyRoleChange } from './role-capability.js';
import { classifyRuleChange } from './rules.js';
import type { Classification, PrivilegeChangeInput } from './types.js';

export * from './types.js';
import type { PrivilegeChangeKind } from './types.js';

/** A proposal waits, then settles exactly once; conflict means its base moved. */
export const PrivilegeChangeStatuses = {
  Pending: 'pending',
  Approved: 'approved',
  Rejected: 'rejected',
  Cancelled: 'cancelled',
  Conflict: 'conflict',
} as const;
export type PrivilegeChangeStatus =
  (typeof PrivilegeChangeStatuses)[keyof typeof PrivilegeChangeStatuses];

/** Every state a decided proposal can settle into. */
export type SettledPrivilegeChangeStatus =
  Exclude<PrivilegeChangeStatus, typeof PrivilegeChangeStatuses.Pending>;

/** One entry per kind, checked complete: a new kind cannot skip its row. */
export type PrivilegeChangeKindMap<T> = { [K in PrivilegeChangeKind]: T };
export { configSnapshotOf } from './config.js';

/**
 * The one entry point: classify any privilege change before it is applied.
 * Expansion and unclassifiable changes wait for a checker; restrictive and neutral
 * changes may land at once. See types.ts for the rule and each kind's module for
 * how its fields are read.
 */
export function classifyPrivilegeChange(input: PrivilegeChangeInput): Classification {
  switch (input.kind) {
    case 'rules':
      return classifyRuleChange(input, input.before, input.after);
    case 'role':
      return classifyRoleChange(input, input.before, input.after);
    case 'capability':
      return classifyCapabilityChange(input, input.targetUserId, input.before, input.after);
    case 'account-access':
      return classifyAccountAccessChange(input, input.targetUserId, input.before, input.after);
    case 'paper-permissions':
      return classifyPaperPermissionChange(input, input.targetUserId, input.before, input.after);
    case 'access-request':
      return classifyAccessRequestDecision(input, input.requesterId, input.asked, input.grantedAdditions, input.removals);
    case 'config-import':
      return classifyConfigImport(input, input.before, input.after);
  }
}

/**
 * Hash of the base a proposal was made against. At approval the base is re-read and
 * re-hashed; a different hash means the ground moved and the proposal is stale.
 * Canonical JSON, so field order never fakes a conflict.
 */
export function hashSnapshot(value: unknown): string {
  return createHash('sha256').update(canonicalJson(value ?? null), 'utf8').digest('hex');
}
