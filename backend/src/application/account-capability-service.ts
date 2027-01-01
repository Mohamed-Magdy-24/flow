import type pg from 'pg';
import { forbiddenBecause, invalid, notFound } from '../shared/errors.js';
import type { Principal } from '../domain/authorization.js';
import { assertSitesInScope, assertUserInScope } from './user-scope.js';
import { can, capabilityRefusal, CAPABILITIES } from '../domain/capabilities.js';
import { GLOBAL_SITE } from '../shared/constants.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { AccountCore, WRITE_CAPS, type CapabilityOverrideInput, type StoredOverride } from './account-core.js';
import { CHECKER_CAPABILITIES, classifyPrivilegeChange, type CapabilityOverrideSnapshot } from '../domain/privilege-change/classify.js';
import type { PrivilegeApplier, PrivilegeChangeService } from './privilege-change-service.js';
import { dryRun, pendingOutcome, requirePrivilege, type PendingPrivilegeOutcome } from './privilege-outcome.js';
import type { PrivilegeChangeRow } from '../infrastructure/repositories/privilege-change-repository.js';
import type { PasswordHasher } from './ports.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { RoleClaimRepository, SetupCodeRepository } from '../infrastructure/repositories/role-claim-repository.js';
import type { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token-repository.js';
import { markGuidesPending } from './guide-state.js';

/** Per-user capability overrides, including the read-only mode built on them. */
export class AccountCapabilityService extends AccountCore {
  constructor(
    pool: pg.Pool, audit: AuditRepository, avatarMaxBytes: number, hasher: PasswordHasher,
    notifications: NotificationRepository, roleClaims: RoleClaimRepository, setupCodes: SetupCodeRepository,
    refreshTokens: RefreshTokenRepository,
    private readonly privilege?: PrivilegeChangeService,
  ) {
    super(pool, audit, avatarMaxBytes, hasher, notifications, roleClaims, setupCodes, refreshTokens);
  }

  /** Per-user capability overrides. Managed by whoever holds admin.userRoles (CFO and GM by default). */
  async listCapabilityOverrides(p: Principal, userId: string): Promise<StoredOverride[]> {
    if (!can(p, 'admin.userRoles')) throw capabilityRefusal(p, 'admin.userRoles', 'Only a top approver can manage capabilities');
    await assertUserInScope(this.pool, p, userId);
    const r = await this.pool.query('SELECT capability, effect, site_id, department_id, expires_at FROM user_capabilities WHERE user_id = $1 ORDER BY capability, site_id, department_id', [userId]);
    return r.rows.map((x) => ({ key: x.capability, effect: x.effect, siteId: x.site_id === GLOBAL_SITE ? null : x.site_id, departmentId: x.department_id === GLOBAL_SITE ? null : x.department_id, expiresAt: x.expires_at ? (x.expires_at as Date).toISOString() : null }));
  }

  /** Replaces the user's overrides. Only enforced capabilities can be overridden; CFO and GM accounts and your own account are fixed. An override can be global, limited to one location, or (departments.viewSpecific only) to one department, and can expire. */
  async setCapabilityOverrides(p: Principal, userId: string, overrides: CapabilityOverrideInput[]): Promise<PendingPrivilegeOutcome | null> {
    return this.gate(p, userId, overrides, 'replace');
  }

  /**
   * Maker-checker gate: classify the dry-run replace. A new allow, a lifted deny
   * (read-only off) or a longer allow waits for a checker; a new deny (read-only
   * on) or a removed allow lands at once.
   */
  private async gate(p: Principal, userId: string, input: CapabilityOverrideInput[] | ((tx: pg.PoolClient) => Promise<CapabilityOverrideInput[]>), operation: string): Promise<PendingPrivilegeOutcome | null> {
    const privilege = requirePrivilege(this.privilege);
    return withTransaction(this.pool, async (tx) => {
      const overrides = typeof input === 'function' ? await input(tx) : input;
      const before = await this.snapshot(tx, userId);
      const after = await dryRun(tx, async () => {
        await this.applyCapabilityOverrides(tx, p, userId, overrides);
        return this.snapshot(tx, userId);
      });
      const classification = classifyPrivilegeChange({ kind: 'capability', makerId: p.id, targetUserId: userId, before, after });
      if (classification.decision === 'pending') {
        const id = await privilege.proposeTx(tx, {
          kind: 'capability', operation, makerId: p.id, targetId: userId, classification,
          beneficiaryUserId: userId, subject: { kind: 'person', userId },
          payload: { userId, overrides }, baseSnapshot: before,
        });
        return pendingOutcome(id, classification);
      }
      await this.applyCapabilityOverrides(tx, p, userId, overrides);
      await this.assertCheckerSurvives(tx, before, after);
      return null;
    });
  }

  private async snapshot(tx: pg.PoolClient, userId: string): Promise<CapabilityOverrideSnapshot[]> {
    const rows = await this.listStored(tx, userId);
    return rows
      .map((o) => ({ key: o.key, effect: o.effect, siteId: o.siteId, departmentId: o.departmentId, expiresAt: o.expiresAt }))
      .sort((a, b) => `${a.key}|${a.siteId ?? ''}|${a.departmentId ?? ''}`.localeCompare(`${b.key}|${b.siteId ?? ''}|${b.departmentId ?? ''}`));
  }

  /** Denying or un-allowing a checker capability must leave a checker for it standing. */
  private async assertCheckerSurvives(tx: pg.PoolClient, before: readonly CapabilityOverrideSnapshot[], after: readonly CapabilityOverrideSnapshot[]): Promise<void> {
    const privilege = requirePrivilege(this.privilege);
    const touched = CHECKER_CAPABILITIES.filter((cap) => [...before, ...after].some((o) => o.key === cap));
    for (const cap of touched) await privilege.assertCheckerSurvives(tx, [cap as never]);
  }

  privilegeApplier(): PrivilegeApplier {
    return {
      checkerCapabilities: () => ['admin.userRoles'],
      assertChecker: async (tx, checker, row: PrivilegeChangeRow) => {
        if (!can(checker, 'admin.userRoles')) throw capabilityRefusal(checker, 'admin.userRoles', 'Only a top approver can manage capabilities');
        const payload = row.payload as { userId: string; overrides: CapabilityOverrideInput[] };
        await assertUserInScope(tx, checker, payload.userId);
        assertSitesInScope(checker, payload.overrides.map((o) => o.siteId).filter((x): x is string => Boolean(x)));
      },
      currentBase: (tx, row) => this.snapshot(tx, (row.payload as { userId: string }).userId),
      apply: async (tx, maker, row: PrivilegeChangeRow) => {
        const payload = row.payload as { userId: string; overrides: CapabilityOverrideInput[] };
        const before = await this.snapshot(tx, payload.userId);
        await this.applyCapabilityOverrides(tx, maker, payload.userId, payload.overrides);
        const after = await this.snapshot(tx, payload.userId);
        await this.assertCheckerSurvives(tx, before, after);
        return { userId: payload.userId, overrides: after };
      },
    };
  }

  /** The override replace itself, inside the caller's transaction, so an access-request decision and its grant commit together. */
  async applyCapabilityOverrides(tx: pg.PoolClient, p: Principal, userId: string, overrides: CapabilityOverrideInput[]): Promise<void> {
    if (!can(p, 'admin.userRoles')) throw capabilityRefusal(p, 'admin.userRoles', 'Only a top approver can manage capabilities');
    if (userId === p.id) throw forbiddenBecause('own_account', 'You cannot change your own capabilities');
    // users.delete belongs to the Administrator alone: it can never be handed out as an override.
    const NEVER_OVERRIDABLE = new Set(['users.delete']);
    const enforced = new Set(CAPABILITIES.filter((c) => c.enforced && !NEVER_OVERRIDABLE.has(c.key)).map((c) => c.key as string));
    const pairs = overrides.map((o) => `${o.key}:${o.siteId ?? ''}:${o.departmentId ?? ''}`);
    if (new Set(pairs).size !== pairs.length || !overrides.every((o) => enforced.has(o.key))) throw invalid('Unknown or not yet enforced capability', { overrides: 'unknown' });
    for (const o of overrides) {
      if (o.departmentId && (o.key !== 'departments.viewSpecific' || o.siteId)) throw invalid('Department scope is only for departments.viewSpecific', { overrides: 'department' });
      if (o.expiresAt && (Number.isNaN(Date.parse(o.expiresAt)) || Date.parse(o.expiresAt) <= Date.now())) throw invalid('Expiry must be a future time', { overrides: 'expiresAt' });
    }
    const u = await tx.query(`SELECT 1 FROM users WHERE id = $1 AND status = 'active'`, [userId]);
    if (!u.rows.length) throw notFound('User not found');
    await assertUserInScope(tx, p, userId);
    assertSitesInScope(p, overrides.map((o) => o.siteId).filter((x): x is string => Boolean(x)));
    const top = await tx.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.top_approver AND r.active`, [userId]);
    if (top.rows.length) throw forbiddenBecause('top_role_protected', 'Top approver capabilities cannot be changed');
    const siteIds = [...new Set(overrides.map((o) => o.siteId).filter((s): s is string => Boolean(s)))];
    if (siteIds.length) {
      const ok = await tx.query('SELECT count(*)::int AS n FROM sites WHERE id = ANY($1)', [siteIds]);
      if (ok.rows[0].n !== siteIds.length) throw invalid('Unknown location', { overrides: 'unknown' });
    }
    const deptIds = [...new Set(overrides.map((o) => o.departmentId).filter((s): s is string => Boolean(s)))];
    if (deptIds.length) {
      const ok = await tx.query('SELECT s.id AS site_id FROM departments d JOIN sites s ON s.id = d.site_id WHERE d.id = ANY($1)', [deptIds]);
      if (ok.rows.length !== deptIds.length) throw invalid('Unknown department', { overrides: 'unknown' });
      assertSitesInScope(p, ok.rows.map((r) => r.site_id as string));
    }
    const before = await this.listStored(tx, userId);
    await tx.query('DELETE FROM user_capabilities WHERE user_id = $1', [userId]);
    for (const o of overrides) {
      await tx.query('INSERT INTO user_capabilities (user_id, capability, effect, site_id, department_id, expires_at, set_by) VALUES ($1,$2,$3,$4,$5,$6,$7)', [userId, o.key, o.effect, o.siteId ?? GLOBAL_SITE, o.departmentId ?? GLOBAL_SITE, o.expiresAt ?? null, p.id]);
    }
    // Tell the account what changed, in the same transaction. A newly
    // allowed capability makes the guides of the roles it holds pending
    // again; a deny-only change (including read-only mode) notifies without
    // pending any guide. Re-saving the same overrides changes nothing and
    // notifies nobody.
    const signature = (o: { key: string; effect: string; siteId?: string | null | undefined; departmentId?: string | null | undefined; expiresAt?: string | null | undefined }) =>
      `${o.key}|${o.effect}|${o.siteId ?? ''}|${o.departmentId ?? ''}|${o.expiresAt ? new Date(o.expiresAt).toISOString() : ''}`;
    const beforeSigs = new Set(before.map(signature));
    const afterSigs = new Set(overrides.map(signature));
    const grantedCapabilities = overrides.filter((o) => o.effect === 'allow' && !beforeSigs.has(signature(o))).map((o) => o.key);
    const changedCapabilities = [
      ...overrides.filter((o) => !beforeSigs.has(signature(o))).map((o) => o.key),
      ...before.filter((o) => !afterSigs.has(signature(o))).map((o) => o.key),
    ];
    const guides = await markGuidesPending(tx, this.notifications, userId, { grantedCapabilities, changedCapabilities });
    await this.audit.append(tx, {
      actorId: p.id, entity: 'user_capabilities', entityId: userId, action: 'replace',
      before: { overrides: before }, after: { overrides: overrides.map((o) => ({ key: o.key, effect: o.effect, siteId: o.siteId ?? null, departmentId: o.departmentId ?? null, expiresAt: o.expiresAt ?? null })), pendingGuideRoles: guides.pendingGuideRoles },
    });
  }

  private async listStored(db: pg.Pool | pg.PoolClient, userId: string): Promise<StoredOverride[]> {
    const r = await db.query('SELECT capability, effect, site_id, department_id, expires_at FROM user_capabilities WHERE user_id = $1', [userId]);
    return r.rows.map((x) => ({ key: x.capability, effect: x.effect, siteId: x.site_id === GLOBAL_SITE ? null : x.site_id, departmentId: x.department_id === GLOBAL_SITE ? null : x.department_id, expiresAt: x.expires_at ? (x.expires_at as Date).toISOString() : null }));
  }

  /** Read-only mode: denies every write capability to the user via global deny overrides, restoring when switched off. Switching on restricts (immediate); switching off lifts denies, so it waits for a checker. */
  async setReadOnly(p: Principal, userId: string, on: boolean): Promise<PendingPrivilegeOutcome | null> {
    if (!can(p, 'admin.userRoles')) throw capabilityRefusal(p, 'admin.userRoles', 'Only a top approver can manage capabilities');
    return this.gate(p, userId, async (tx) => {
      const keep = (await this.listStored(tx, userId)).filter((o) => !(o.effect === 'deny' && !o.siteId && !o.departmentId && WRITE_CAPS.includes(o.key)));
      const next: CapabilityOverrideInput[] = keep.map((o) => ({ key: o.key, effect: o.effect, ...(o.siteId ? { siteId: o.siteId } : {}), ...(o.departmentId ? { departmentId: o.departmentId } : {}), ...(o.expiresAt ? { expiresAt: o.expiresAt } : {}) }));
      if (on) for (const k of WRITE_CAPS) next.push({ key: k, effect: 'deny' });
      return next;
    }, on ? 'read-only-on' : 'read-only-off');
  }
}
