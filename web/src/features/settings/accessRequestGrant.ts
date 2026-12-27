import type { AccessRequestItem, AccessRequestStatus } from '../../shared/api/types';

/** The request states as values, so screens compare against the enum, never a bare string. */
export const AccessRequestStatuses = {
  Pending: 'pending',
  Approved: 'approved',
  Rejected: 'rejected',
  Cancelled: 'cancelled',
} as const satisfies { [name: string]: AccessRequestStatus };

/** True while a request still waits for a decision. */
export function isPendingAccessRequest(item: { status: string }): boolean {
  return item.status === AccessRequestStatuses.Pending;
}

export interface AccessGrantSelection {
  roleCodes: string[];
  typeCodes: string[];
  siteIds: string[];
  capabilityKeys: string[];
}

const unique = (values: string[]): string[] => [...new Set(values)];

/**
 * The final grant an approver is about to send, prefilled from what the
 * requester already holds plus what they asked for. An approver who cannot
 * grant roles or capabilities never carries the asked-for roles or
 * capabilities into the payload: their prefill is the requester's current
 * roles only, with empty capabilities, so approving the types and locations
 * they may grant is not refused for grants they never meant to make.
 */
export function prefillAccessGrant(
  item: AccessRequestItem,
  canGrantRoles: boolean,
): AccessGrantSelection {
  const current = item.requester;
  return {
    roleCodes: unique([
      ...(current?.roleCodes ?? []),
      ...(canGrantRoles ? item.roleCodes : []),
    ]),
    typeCodes: unique([...(current?.typeCodes ?? []), ...item.typeCodes]),
    siteIds: unique([...(current?.siteIds ?? []), ...item.siteIds]),
    capabilityKeys: canGrantRoles ? unique(item.capabilityKeys) : [],
  };
}

/**
 * The approve body, with every grant key present, or null when there are no
 * roles to send. An empty role list is never sent — it would replace the
 * requester's roles with none — so a cleared selection falls back to the
 * current roles, and a requester with no current roles cannot be approved
 * from the edit dialog.
 */
export function accessGrantPayload(
  selection: AccessGrantSelection,
  currentRoleCodes: string[],
  note: string,
): (AccessGrantSelection & { note?: string }) | null {
  const roleCodes = unique(
    selection.roleCodes.length > 0 ? selection.roleCodes : currentRoleCodes,
  );
  if (roleCodes.length === 0) return null;
  const trimmed = note.trim();
  return {
    roleCodes,
    typeCodes: unique(selection.typeCodes),
    siteIds: unique(selection.siteIds),
    capabilityKeys: unique(selection.capabilityKeys),
    ...(trimmed ? { note: trimmed } : {}),
  };
}

/**
 * The translation key for a known status, or null for anything else: an
 * unknown status is shown as itself, never dressed up as pending and never
 * as a raw translation key.
 */
export function accessRequestStatusKey(status: string): string | null {
  switch (status) {
    case AccessRequestStatuses.Pending:
      return 'req.pending';
    case AccessRequestStatuses.Approved:
      return 'req.approved';
    case AccessRequestStatuses.Rejected:
      return 'req.rejected';
    case AccessRequestStatuses.Cancelled:
      return 'req.withdrawn';
    default:
      return null;
  }
}

/** Badge tone for a request status; unknown statuses stay neutral. */
export function accessRequestStatusTone(status: string): 'success' | 'danger' | 'neutral' {
  if (status === AccessRequestStatuses.Approved) return 'success';
  if (status === AccessRequestStatuses.Rejected) return 'danger';
  return 'neutral';
}
