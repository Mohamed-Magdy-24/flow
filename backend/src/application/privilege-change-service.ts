import type pg from 'pg';
import { AppError, conflict, forbidden, forbiddenBecause, notFound } from '../shared/errors.js';
import { can, type CapabilityKey } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import { PrivilegeChangeStatuses, hashSnapshot, type Classification, type PrivilegeChangeKind, type PrivilegeChangeKindMap, type SettledPrivilegeChangeStatus } from '../domain/privilege-change/classify.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { PrivilegeChangeRepository, PrivilegeChangeRow } from '../infrastructure/repositories/privilege-change-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';

/** Maker-checker: expansion proposals wait here for a checker who is neither maker nor beneficiary. */
export interface PrivilegeApplier {
  checkerCapabilities(row: PrivilegeChangeRow): readonly CapabilityKey[];
  assertChecker(tx: pg.PoolClient, checker: Principal, row: PrivilegeChangeRow): Promise<void>;
  currentBase(tx: pg.PoolClient, row: PrivilegeChangeRow): Promise<unknown>;
  apply(tx: pg.PoolClient, maker: Principal, row: PrivilegeChangeRow): Promise<unknown>;
}

export interface ProposeInput {
  kind: PrivilegeChangeKind; operation: string; makerId: string; beneficiaryUserId: string | null;
  subject: {[key: string]: unknown}; targetId: string | null; classification: Classification;
  payload: {[key: string]: unknown}; baseSnapshot: unknown;
}

export const CHECKER_CAPABILITY: PrivilegeChangeKindMap<readonly CapabilityKey[]> = {
  rules: ['access.rules.manage'], role: ['admin.userRoles'], capability: ['admin.userRoles'],
  'account-access': ['admin.access'], 'paper-permissions': ['admin.access'],
  'access-request': ['admin.access', 'admin.userRoles'], 'config-import': ['admin.configTransfer'],
};

/** Checker-inbox view: payload/subject/base snapshot+hash never cross the wire; diff/reasons are the judged view. */
export type PrivilegeChangeView = Omit<PrivilegeChangeRow, 'createdAt' | 'decidedAt' | 'appliedAt' | 'payload' | 'subject' | 'baseSnapshot' | 'baseHash'>
  & { createdAt: string; decidedAt: string | null; appliedAt: string | null };

const toView = (r: PrivilegeChangeRow): PrivilegeChangeView => {
  const { payload: _payload, subject: _subject, baseSnapshot: _base, baseHash: _hash, ...rest } = r;
  return { ...rest, createdAt: r.createdAt.toISOString(), decidedAt: r.decidedAt?.toISOString() ?? null, appliedAt: r.appliedAt?.toISOString() ?? null };
};

export class PrivilegeChangeService {
  constructor(
    private readonly pool: pg.Pool, private readonly audit: AuditRepository,
    private readonly notifications: NotificationRepository, private readonly repo: PrivilegeChangeRepository,
    private readonly users: UserRepository, private readonly appliers: Partial<PrivilegeChangeKindMap<PrivilegeApplier>>,
  ) {}

  private capsFor(row: PrivilegeChangeRow): readonly CapabilityKey[] {
    return this.appliers[row.kind]?.checkerCapabilities(row) ?? CHECKER_CAPABILITY[row.kind];
  }

  /** Payload-specific checker caps (account-access/access-request narrow by payload), not just the kind's. */
  private mayCheckRow(p: Principal, row: PrivilegeChangeRow): boolean { return this.capsFor(row).some((cap) => can(p, cap)); }
  /** Anyone who could check some proposal: kind caps plus users.suspend (reactivation proposals). */
  private mayCheckAny(p: Principal): boolean {
    return [...new Set<CapabilityKey>([...Object.values(CHECKER_CAPABILITY).flat(), 'users.suspend'])].some((cap) => can(p, cap));
  }

  async proposeTx(tx: pg.PoolClient, input: ProposeInput): Promise<string> {
    let id: string;
    try {
      id = await this.repo.insert(tx, { ...input, baseHash: hashSnapshot(input.baseSnapshot) });
    } catch (e) {
      if (typeof e === 'object' && e !== null && (e as { code?: string }).code === '23505') {
        throw conflict('A change to this is already waiting for a checker');
      }
      throw e;
    }
    await this.audit.append(tx, {
      actorId: input.makerId, entity: 'privilege_change_request', entityId: id, action: 'propose',
      before: input.baseSnapshot,
      after: { kind: input.kind, operation: input.operation, classification: input.classification.classification, reasons: input.classification.reasons, selfBenefit: input.classification.selfBenefit, payload: input.payload },
    });
    const notifyCaps = this.appliers[input.kind]?.checkerCapabilities({ kind: input.kind, payload: input.payload } as PrivilegeChangeRow) ?? CHECKER_CAPABILITY[input.kind];
    const checkers = (await this.repo.checkerIds(tx, notifyCaps))
      .filter((x) => x !== input.makerId && x !== input.beneficiaryUserId);
    if (checkers.length) {
      await this.notifications.insertMany(tx, checkers.map((userId) => ({ userId, documentId: null, event: 'privilege_change_submitted', payload: { requestId: id, kind: input.kind, operation: input.operation } })));
    }
    return id;
  }

  /** Lockout guard for immediate changes: a checker for the capability must survive. */
  async assertCheckerSurvives(tx: pg.PoolClient, caps: readonly CapabilityKey[]): Promise<void> {
    if ((await this.repo.checkerIds(tx, caps)).length === 0) throw conflict('This would leave nobody able to check privilege changes');
  }

  async list(p: Principal, filter: { status?: string; kind?: PrivilegeChangeKind; mine?: boolean }): Promise<{ items: PrivilegeChangeView[]; pending: number }> {
    const checker = this.mayCheckAny(p);
    // Transaction pins tenant GUCs: migration 115's restrictive RLS admits no row to a bare pool query under flow_app.
    const rows = await withTransaction(this.pool, (tx) => this.repo.list(tx, { status: filter.status, kind: filter.kind, ...(filter.mine || !checker ? { makerId: p.id } : {}) }, 200));
    const visible = checker && !filter.mine ? rows.filter((r) => r.makerId === p.id || this.mayCheckRow(p, r)) : rows;
    return { items: visible.map(toView), pending: visible.filter((r) => r.status === PrivilegeChangeStatuses.Pending).length };
  }

  async get(p: Principal, id: string): Promise<PrivilegeChangeView> {
    const row = await withTransaction(this.pool, (tx) => this.repo.byId(tx, id));
    if (!row || (row.makerId !== p.id && !this.mayCheckRow(p, row))) throw notFound('Privilege change not found');
    return toView(row);
  }

  private assertNotBeneficiary(checker: Principal, row: PrivilegeChangeRow): void {
    const s = row.subject;
    const gains =
      row.beneficiaryUserId === checker.id ||
      (s.kind === 'person' && s.userId === checker.id) ||
      (s.kind === 'role' && typeof s.roleCode === 'string' && checker.roles.includes(s.roleCode)) ||
      (s.kind === 'factory' && typeof s.siteId === 'string' && checker.siteIds.includes(s.siteId)) ||
      (s.kind === 'department' && s.departmentId === checker.departmentId);
    // An 'everyone' grant names no specific beneficiary; counting it would leave
    // nobody able to check it. The maker check still applies.
    if (gains) throw forbidden('The checker cannot be someone who gains from the change');
  }

  private async fresh(tx: pg.PoolClient, userId: string): Promise<Principal> {
    const p = await this.users.loadPrincipal(tx, userId);
    if (!p) throw forbidden('That account is no longer active');
    return p;
  }

  private async settle(tx: pg.PoolClient, actorId: string, row: PrivilegeChangeRow, status: SettledPrivilegeChangeStatus, note: string | null, result?: unknown): Promise<void> {
    await this.repo.decide(tx, row.id, { status, checkerId: status === PrivilegeChangeStatuses.Cancelled ? null : actorId, note, result });
    await this.audit.append(tx, {
      actorId, entity: 'privilege_change_request', entityId: row.id, action: status,
      before: { status: PrivilegeChangeStatuses.Pending, kind: row.kind, operation: row.operation, makerId: row.makerId },
      after: { status, note, ...(result !== undefined ? { result } : {}) },
    });
    const recipients = [...new Set([row.makerId, row.beneficiaryUserId].filter((x): x is string => Boolean(x) && x !== actorId))];
    if (recipients.length) {
      await this.notifications.insertMany(tx, recipients.map((userId) => ({ userId, documentId: null, event: `privilege_change_${status}`, payload: { requestId: row.id, kind: row.kind, operation: row.operation, note: note ?? '' } })));
    }
  }

  async approve(p: Principal, id: string, note?: string): Promise<PrivilegeChangeView> {
    const outcome = await withTransaction(this.pool, async (tx) => {
      const row = await this.repo.byId(tx, id, true);
      if (!row) throw notFound('Privilege change not found');
      if (row.status !== PrivilegeChangeStatuses.Pending) throw conflict('This change was already decided');
      if (row.makerId === p.id) throw forbidden('The maker cannot check their own change');
      const checker = await this.fresh(tx, p.id);
      this.assertNotBeneficiary(checker, row);
      const applier = this.appliers[row.kind];
      if (!applier) throw conflict(`Checking ${row.kind} changes is not wired yet`);
      const caps = this.capsFor(row);
      if (!caps.some((cap) => can(checker, cap))) throw forbiddenBecause('cannot_check_change', 'Checking this change is not open to your account');
      await applier.assertChecker(tx, checker, row);
      const maker = await this.users.loadPrincipal(tx, row.makerId);
      const stale = async (why: string) => {
        await this.settle(tx, checker.id, row, 'conflict', why);
        return { conflict: why } as const;
      };
      if (!maker || !caps.some((cap) => can(maker, cap))) return stale('The maker no longer holds the right to make this change');
      if (hashSnapshot(await applier.currentBase(tx, row)) !== row.baseHash) {
        return stale('What this change was based on has moved since it was proposed');
      }
      await tx.query('SAVEPOINT privilege_apply');
      let result: unknown;
      try {
        result = await applier.apply(tx, maker, row);
        // Lockout guard: at least one checker for this kind must survive the change.
        const survivors = await this.repo.checkerIds(tx, caps);
        if (survivors.length === 0) throw conflict('This would leave nobody able to check privilege changes');
      } catch (e) {
        await tx.query('ROLLBACK TO SAVEPOINT privilege_apply');
        if (e instanceof AppError) return stale(e.message);
        throw e;
      }
      await tx.query('RELEASE SAVEPOINT privilege_apply');
      await this.settle(tx, checker.id, row, 'approved', note ?? null, result);
      return { row: (await this.repo.byId(tx, id))! } as const;
    });
    if ('conflict' in outcome) throw conflict(outcome.conflict);
    return toView(outcome.row);
  }

  async reject(p: Principal, id: string, note?: string): Promise<PrivilegeChangeView> {
    return withTransaction(this.pool, async (tx) => {
      const row = await this.repo.byId(tx, id, true);
      if (!row) throw notFound('Privilege change not found');
      if (row.status !== PrivilegeChangeStatuses.Pending) throw conflict('This change was already decided');
      if (row.makerId === p.id) throw forbidden('The maker cannot check their own change; cancel it instead');
      const checker = await this.fresh(tx, p.id);
      this.assertNotBeneficiary(checker, row);
      if (!this.capsFor(row).some((cap) => can(checker, cap))) throw forbiddenBecause('cannot_check_change', 'Checking this change is not open to your account');
      await this.settle(tx, checker.id, row, 'rejected', note ?? null);
      return toView((await this.repo.byId(tx, id))!);
    });
  }

  async cancel(p: Principal, id: string): Promise<PrivilegeChangeView> {
    return withTransaction(this.pool, async (tx) => {
      const row = await this.repo.byId(tx, id, true);
      if (!row || row.makerId !== p.id) throw notFound('Privilege change not found');
      if (row.status !== PrivilegeChangeStatuses.Pending) throw conflict('This change was already decided');
      await this.settle(tx, p.id, row, 'cancelled', null);
      return toView((await this.repo.byId(tx, id))!);
    });
  }
}
