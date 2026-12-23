import type pg from 'pg';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import type { Principal } from '../domain/authorization.js';
import { assertSitesInScope, assertUserInScope } from './user-scope.js';
import { can, capabilityRefusal, CAPABILITIES } from '../domain/capabilities.js';
import { GLOBAL_SITE } from '../shared/constants.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { AccountCore, WRITE_CAPS, type CapabilityOverrideInput, type StoredOverride } from './account-core.js';
import { markGuidesPending } from './guide-state.js';

/** Per-user capability overrides, including the read-only mode built on them. */
export class AccountCapabilityService extends AccountCore {
  /** Per-user capability overrides. Managed by whoever holds admin.userRoles (CFO and GM by default). */
  async listCapabilityOverrides(p: Principal, userId: string): Promise<StoredOverride[]> {
    if (!can(p, 'admin.userRoles')) throw capabilityRefusal(p, 'admin.userRoles', 'Only a top approver can manage capabilities');
    await assertUserInScope(this.pool, p, userId);
    const r = await this.pool.query('SELECT capability, effect, site_id, department_id, expires_at FROM user_capabilities WHERE user_id = $1 ORDER BY capability, site_id, department_id', [userId]);
    return r.rows.map((x) => ({ key: x.capability, effect: x.effect, siteId: x.site_id === GLOBAL_SITE ? null : x.site_id, departmentId: x.department_id === GLOBAL_SITE ? null : x.department_id, expiresAt: x.expires_at ? (x.expires_at as Date).toISOString() : null }));
  }

  /** Replaces the user's overrides. Only enforced capabilities can be overridden; CFO and GM accounts and your own account are fixed. An override can be global, limited to one location, or (departments.viewSpecific only) to one department, and can expire. */
  async setCapabilityOverrides(p: Principal, userId: string, overrides: CapabilityOverrideInput[]): Promise<void> {
    await withTransaction(this.pool, (tx) => this.applyCapabilityOverrides(tx, p, userId, overrides));
  }

  /** The override replace itself, inside the caller's transaction, so an access-request decision and its grant commit together. */
  async applyCapabilityOverrides(tx: pg.PoolClient, p: Principal, userId: string, overrides: CapabilityOverrideInput[]): Promise<void> {
    if (!can(p, 'admin.userRoles')) throw capabilityRefusal(p, 'admin.userRoles', 'Only a top approver can manage capabilities');
    if (userId === p.id) throw forbidden('You cannot change your own capabilities');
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
    if (top.rows.length) throw forbidden('Top approver capabilities cannot be changed');
    const siteIds = [...new Set(overrides.map((o) => o.siteId).filter((s): s is string => Boolean(s)))];
    if (siteIds.length) {
      const ok = await tx.query('SELECT count(*)::int AS n FROM sites WHERE id = ANY($1)', [siteIds]);
      if (ok.rows[0].n !== siteIds.length) throw invalid('Unknown location', { overrides: 'unknown' });
    }
    const deptIds = [...new Set(overrides.map((o) => o.departmentId).filter((s): s is string => Boolean(s)))];
    if (deptIds.length) {
      const ok = await tx.query('SELECT s.id AS site_id FROM departments d JOIN sites s ON s.id = d.site_id WHERE d.id = ANY($1)', [deptIds]);
      if (ok.rows.length !== deptIds.length) throw invalid('Unknown department', { overrides: 'unknown' });
      if (!can(p, 'visibility.otherFactories')) assertSitesInScope(p, ok.rows.map((r) => r.site_id as string));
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

  /** Read-only mode: denies every write capability to the user via global deny overrides, restoring when switched off. */
  async setReadOnly(p: Principal, userId: string, on: boolean): Promise<void> {
    if (!can(p, 'admin.userRoles')) throw capabilityRefusal(p, 'admin.userRoles', 'Only a top approver can manage capabilities');
    const keep = (await this.listStored(this.pool, userId)).filter((o) => !(o.effect === 'deny' && !o.siteId && !o.departmentId && WRITE_CAPS.includes(o.key)));
    const next: CapabilityOverrideInput[] = keep.map((o) => ({ key: o.key, effect: o.effect, ...(o.siteId ? { siteId: o.siteId } : {}), ...(o.departmentId ? { departmentId: o.departmentId } : {}), ...(o.expiresAt ? { expiresAt: o.expiresAt } : {}) }));
    if (on) for (const k of WRITE_CAPS) next.push({ key: k, effect: 'deny' });
    await withTransaction(this.pool, (tx) => this.applyCapabilityOverrides(tx, p, userId, next));
  }
}
