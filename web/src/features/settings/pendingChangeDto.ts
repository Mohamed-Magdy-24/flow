import { api } from '../../shared/api/client';

/**
 * Maker-checker (separation of duties) on the web: a write that widens what
 * someone may do answers 202 with a pending outcome instead of applying, and
 * the proposal waits in the Pending changes queue for a second person.
 * Everything crossing the wire is parsed here into named DTOs; screens never
 * read raw maps.
 */
export type PrivilegeChangeKind =
  | 'rules' | 'role' | 'capability' | 'account-access'
  | 'paper-permissions' | 'access-request' | 'config-import';
/** The request states as values, so screens compare against the enum, never a bare string. */
export const PrivilegeChangeStatuses = {
  Pending: 'pending',
  Approved: 'approved',
  Rejected: 'rejected',
  Cancelled: 'cancelled',
  Conflict: 'conflict',
} as const;
export type PrivilegeChangeStatus =
  (typeof PrivilegeChangeStatuses)[keyof typeof PrivilegeChangeStatuses];

/** Which way a diff line moves access, as values with the tone each one carries. */
export const DiffDirections = {
  Expansion: 'expansion',
  Restrictive: 'restrictive',
  Neutral: 'neutral',
  Unknown: 'unknown',
} as const;
export type DiffDirection = (typeof DiffDirections)[keyof typeof DiffDirections];

export type PendingTone = 'neutral' | 'success' | 'warning' | 'danger';

/** Badge tone a status carries: waiting warns, approved settles, refused or stale alarms. */
export function privilegeChangeStatusTone(status: PrivilegeChangeStatus): PendingTone {
  switch (status) {
    case PrivilegeChangeStatuses.Approved: return 'success';
    case PrivilegeChangeStatuses.Rejected:
    case PrivilegeChangeStatuses.Conflict: return 'danger';
    case PrivilegeChangeStatuses.Cancelled: return 'neutral';
    case PrivilegeChangeStatuses.Pending: return 'warning';
  }
}

/** Badge tone a diff direction carries: widening warns, narrowing settles, unproven alarms. */
export function diffDirectionTone(direction: DiffDirection): PendingTone {
  switch (direction) {
    case DiffDirections.Restrictive: return 'success';
    case DiffDirections.Neutral: return 'neutral';
    case DiffDirections.Unknown: return 'danger';
    case DiffDirections.Expansion: return 'warning';
  }
}

export interface PendingDiffEntry {
  path: string;
  before: string;
  after: string;
  direction: DiffDirection;
  reason: string;
}

export interface PendingChange {
  id: string;
  kind: PrivilegeChangeKind;
  operation: string;
  status: PrivilegeChangeStatus;
  makerId: string;
  makerName: string;
  checkerName: string;
  classification: string;
  selfBenefit: boolean;
  lockoutRisk: boolean;
  reasons: string[];
  diff: PendingDiffEntry[];
  decisionNote: string;
  createdAt: string;
}

/** The 202 answer of a write that must wait for a checker. */
export interface PendingOutcome {
  privilegeChangeRequestId: string;
  diff: PendingDiffEntry[];
}

type Raw = { [key: string]: unknown };
const raw = (value: unknown): Raw =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Raw) : {};
const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

/** A diff value as a person reads it: scalars plainly, sets joined, the rest as JSON. */
export function diffValueText(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.length ? value.map(diffValueText).join(', ') : '—';
  }
  return JSON.stringify(value);
}

const DIRECTIONS: DiffDirection[] = Object.values(DiffDirections);

export function parseDiff(value: unknown): PendingDiffEntry[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => {
    const e = raw(entry);
    const direction = text(e.direction) as DiffDirection;
    return {
      path: text(e.path),
      before: diffValueText(e.before),
      after: diffValueText(e.after),
      direction: DIRECTIONS.includes(direction) ? direction : DiffDirections.Unknown,
      reason: text(e.reason),
    };
  });
}

const KINDS: PrivilegeChangeKind[] = [
  'rules', 'role', 'capability', 'account-access',
  'paper-permissions', 'access-request', 'config-import',
];
const STATUSES: PrivilegeChangeStatus[] = Object.values(PrivilegeChangeStatuses);

export function parsePendingChange(value: unknown): PendingChange {
  const r = raw(value);
  const kind = text(r.kind) as PrivilegeChangeKind;
  const status = text(r.status) as PrivilegeChangeStatus;
  return {
    id: text(r.id),
    kind: KINDS.includes(kind) ? kind : 'rules',
    operation: text(r.operation),
    status: STATUSES.includes(status) ? status : PrivilegeChangeStatuses.Pending,
    makerId: text(r.makerId),
    makerName: text(r.makerName),
    checkerName: text(r.checkerName),
    classification: text(r.classification),
    selfBenefit: r.selfBenefit === true,
    lockoutRisk: r.lockoutRisk === true,
    reasons: texts(r.reasons),
    diff: parseDiff(r.diff),
    decisionNote: text(r.decisionNote),
    createdAt: text(r.createdAt),
  };
}

/** The pending outcome of a write, or null when the write applied at once. */
export function pendingOutcome(result: unknown): PendingOutcome | null {
  const r = raw(result);
  if (r.status !== PrivilegeChangeStatuses.Pending || typeof r.privilegeChangeRequestId !== 'string') return null;
  return { privilegeChangeRequestId: r.privilegeChangeRequestId, diff: parseDiff(r.diff) };
}

export interface PendingChangeQueue {
  items: PendingChange[];
  pending: number;
}

export const pendingChangesApi = {
  list: async (mine: boolean): Promise<PendingChangeQueue> => {
    const body = raw(await api<unknown>(`/privilege-changes${mine ? '?mine=true' : ''}`));
    const items = Array.isArray(body.items) ? body.items.map(parsePendingChange) : [];
    return { items, pending: typeof body.pending === 'number' ? body.pending : 0 };
  },
  decide: async (id: string, action: 'approve' | 'reject' | 'cancel', note: string) =>
    parsePendingChange(
      await api<unknown>(`/privilege-changes/${id}/${action}`, {
        method: 'POST',
        body: action === 'cancel' || !note.trim() ? {} : { note: note.trim() },
      }),
    ),
};

/** Who may check: the same capabilities the server asks for, by their web action names. */
export const CHECKER_ACTIONS = ['rulesManage', 'manageUserRoles', 'manageAccess', 'configTransfer'];
export const canCheckPendingChanges = (can: (action: string) => boolean): boolean =>
  CHECKER_ACTIONS.some((action) => can(action));
