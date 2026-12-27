/**
 * The states an account and its access requests move through, as values:
 * services and audit rows name the state through these, never a bare
 * string, so a renamed state is one edit and a mistyped one cannot compile.
 */
export const AccountStatus = {
  Active: 'active',
  Disabled: 'disabled',
  Deleted: 'deleted',
} as const;
export type AccountStatus = (typeof AccountStatus)[keyof typeof AccountStatus];

/** The states an administrator may set directly; deletion is its own act. */
export type AccountSetStatus = Exclude<AccountStatus, typeof AccountStatus.Deleted>;

/** An access request waits, then is decided exactly once. */
export const AccessRequestStatuses = {
  Pending: 'pending',
  Approved: 'approved',
  Rejected: 'rejected',
  Cancelled: 'cancelled',
} as const;
export type AccessRequestStatus =
  (typeof AccessRequestStatuses)[keyof typeof AccessRequestStatuses];
