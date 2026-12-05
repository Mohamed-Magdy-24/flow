import type pg from 'pg';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import { visibleSiteIds, type Principal } from '../domain/authorization.js';
import { assertSitesInScope, assertUserInScope } from './user-scope.js';
import { can, CAPABILITIES } from '../domain/capabilities.js';
import { ALL_ROLES, ROLE } from '../domain/roles.js';
import type { PasswordHasher } from './ports.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import { GLOBAL_SITE } from '../shared/constants.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';


/** Returns the image type from magic bytes; never trusts the client's content type. */
export function sniffImage(buf: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

export interface AccessUser {
  id: string;
  publicId: string;
  fullName: string;
  email: string;
  roleCodes: string[];
  siteIds: string[];
  typeCodes: string[];
  createdAt: string;
  hasAvatar: boolean;
  departmentId: string | null;
}

/** Self-registration, profile, photo, directory and the access grants for new accounts. */
export class AccountService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly avatarMaxBytes: number,
    private readonly hasher: PasswordHasher,
    private readonly notifications: NotificationRepository,
  ) {}

  /** A new registration has no roles, no factories and no document grants: it can sign in and edit its profile, nothing else.
      It carries the department chosen at signup, so the first approval step (the department manager) can find its documents. */
  /** Returns null when the email already has an account. The caller answers the same way either way, so the response does not reveal which emails exist. */
  async register(input: { fullName: string; email: string; password: string; departmentId: string; jobTitle: string; locale?: 'en' | 'ar' | undefined }): Promise<{ id: string; publicId: string } | null> {
    const email = input.email.trim().toLowerCase();
    const hash = await this.hasher.hash(input.password);
    return withTransaction(this.pool, async (tx) => {
      const dup = await tx.query('SELECT id FROM users WHERE lower(email) = $1', [email]);
      if (dup.rows.length) {
        const existingId = dup.rows[0].id as string;
        await this.audit.append(tx, { actorId: existingId, entity: 'user', entityId: existingId, action: 'register_duplicate', before: null, after: null });
        return null;
      }
      const dep = await tx.query('SELECT 1 FROM departments d JOIN sites s ON s.id = d.site_id WHERE d.id = $1 AND s.active', [input.departmentId]);
      if (!dep.rows.length) throw invalid('Unknown department', { departmentId: 'unknown' });
      const r = await tx.query('INSERT INTO users (email, full_name, password_hash, department_id, job_title, locale) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, public_id', [email, input.fullName.trim(), hash, input.departmentId, input.jobTitle.trim(), input.locale ?? 'en']);
      await this.audit.append(tx, { actorId: r.rows[0].id, entity: 'user', entityId: r.rows[0].id, action: 'register', before: null, after: { email, departmentId: input.departmentId, jobTitle: input.jobTitle.trim() } });
      return { id: r.rows[0].id, publicId: r.rows[0].public_id };
    });
  }

  /** The departments a registration form can offer: every department of an active factory. */
  async registrationOptions(): Promise<{ id: string; siteCode: string; nameEn: string; nameAr: string }[]> {
    const r = await this.pool.query(
      `SELECT d.id, s.code AS site_code, d.name_en, d.name_ar FROM departments d JOIN sites s ON s.id = d.site_id WHERE s.active ORDER BY s.code, d.name_en`,
    );
    return r.rows.map((x) => ({ id: x.id, siteCode: x.site_code, nameEn: x.name_en, nameAr: x.name_ar }));
  }

  async updateProfile(p: Principal, input: { fullName?: string | undefined; locale?: 'en' | 'ar' | undefined; jobTitle?: string | null | undefined; phone?: string | null | undefined }): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const sets: string[] = [];
      const vals: unknown[] = [p.id];
      const add = (col: string, v: unknown) => {
        vals.push(v);
        sets.push(`${col} = $${vals.length}`);
      };
      if (input.fullName !== undefined) add('full_name', input.fullName.trim());
      if (input.locale !== undefined) add('locale', input.locale);
      if (input.jobTitle !== undefined) add('job_title', input.jobTitle?.trim() || null);
      if (input.phone !== undefined) add('phone', input.phone?.trim() || null);
      if (!sets.length) return;
      await tx.query(`UPDATE users SET ${sets.join(', ')}, updated_at = now() WHERE id = $1`, vals);
      await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: p.id, action: 'update_profile', before: null, after: { fields: Object.keys(input) } });
    });
  }

  async setAvatar(p: Principal, data: Buffer): Promise<void> {
    if (data.length === 0 || data.length > this.avatarMaxBytes) throw invalid(`Photo must be ${Math.round(this.avatarMaxBytes / 1048576)} MB or smaller`, { file: 'size' });
    const mime = sniffImage(data);
    if (!mime) throw invalid('Photo must be a PNG, JPEG or WebP image', { file: 'type' });
    await this.pool.query('UPDATE users SET avatar = $2, avatar_mime = $3, avatar_updated_at = now(), updated_at = now() WHERE id = $1', [p.id, data, mime]);
  }

  async removeAvatar(p: Principal): Promise<void> {
    await this.pool.query('UPDATE users SET avatar = NULL, avatar_mime = NULL, avatar_updated_at = NULL WHERE id = $1', [p.id]);
  }

  /** A photo is visible to its owner and to accounts that share a factory with the owner (or see all factories). */
  async avatar(p: Principal, userId: string): Promise<{ data: Buffer; mime: string } | null> {
    const r = await this.pool.query(
      `SELECT u.avatar, u.avatar_mime FROM users u
       WHERE u.id = $1 AND u.avatar IS NOT NULL
         AND ($1 = $2 OR $3::bool OR EXISTS (SELECT 1 FROM user_sites a JOIN user_sites b ON b.site_id = a.site_id WHERE a.user_id = $2 AND b.user_id = u.id))`,
      [userId, p.id, can(p, 'visibility.otherFactories')],
    );
    return r.rows[0] ? { data: r.rows[0].avatar, mime: r.rows[0].avatar_mime } : null;
  }

  /** What other users may see: ID, name, photo flag. Never email or roles. Only people of the caller's own factories (all factories with visibility.otherFactories). */
  async directory(p: Principal): Promise<{ id: string; publicId: string; fullName: string; hasAvatar: boolean }[]> {
    const r = await this.pool.query(
      `SELECT u.id, u.public_id, u.full_name, u.avatar IS NOT NULL AS has_avatar FROM users u
       WHERE u.status = 'active'
         AND (u.id = $1 OR $2::bool OR EXISTS (SELECT 1 FROM user_sites a JOIN user_sites b ON b.site_id = a.site_id WHERE a.user_id = $1 AND b.user_id = u.id))
       ORDER BY u.full_name`,
      [p.id, can(p, 'visibility.otherFactories')],
    );
    return r.rows.map((x) => ({ id: x.id, publicId: x.public_id, fullName: x.full_name, hasAvatar: x.has_avatar }));
  }

  private requireAccess(p: Principal): void {
    if (!can(p, 'admin.access')) throw forbidden('Only the finance manager or a top approver can grant access');
  }

  /** The choices the access screen offers: enabled document types and active factories. */
  async accessOptions(p: Principal): Promise<{ types: { code: string; nameEn: string; nameAr: string }[]; sites: { id: string; code: string; nameEn: string; nameAr: string }[]; departments: { id: string; siteId: string; nameEn: string; nameAr: string }[] }> {
    this.requireAccess(p);
    const t = await this.pool.query('SELECT code, name_en, name_ar FROM document_types WHERE enabled ORDER BY code');
    const s = await this.pool.query('SELECT id, code, name_en, name_ar FROM sites WHERE active ORDER BY code');
    const d = await this.pool.query('SELECT id, site_id, name_en, name_ar FROM departments ORDER BY site_id, name_en');
    return {
      departments: d.rows.map((x) => ({ id: x.id, siteId: x.site_id, nameEn: x.name_en, nameAr: x.name_ar })),
      types: t.rows.map((x) => ({ code: x.code, nameEn: x.name_en, nameAr: x.name_ar })),
      sites: s.rows.map((x) => ({ id: x.id, code: x.code, nameEn: x.name_en, nameAr: x.name_ar })),
    };
  }

  async listAccess(p: Principal): Promise<AccessUser[]> {
    this.requireAccess(p);
    const vis = visibleSiteIds(p);
    const r = await this.pool.query(
      `SELECT u.id, u.public_id, u.full_name, u.email, u.created_at, u.avatar IS NOT NULL AS has_avatar, u.department_id,
         COALESCE((SELECT array_agg(ro.code) FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id WHERE ur.user_id = u.id), '{}') AS role_codes,
         COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = u.id), '{}') AS site_ids,
         COALESCE((SELECT array_agg(t.code) FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id WHERE g.user_id = u.id), '{}') AS type_codes
       FROM users u WHERE u.status = 'active'
         AND ($1::boolean OR u.id = $3 OR EXISTS (SELECT 1 FROM user_sites v WHERE v.user_id = u.id AND v.site_id = ANY($2::uuid[])) OR u.department_id IN (SELECT id FROM departments WHERE site_id = ANY($2::uuid[])))
       ORDER BY (SELECT count(*) FROM user_roles x WHERE x.user_id = u.id) , u.created_at DESC`,
      [vis === 'all', vis === 'all' ? [] : [...vis], p.id],
    );
    return r.rows.map((x) => ({
      id: x.id, publicId: x.public_id, fullName: x.full_name, email: x.email, roleCodes: x.role_codes, siteIds: x.site_ids,
      typeCodes: x.type_codes, createdAt: x.created_at.toISOString(), hasAvatar: x.has_avatar, departmentId: x.department_id,
    }));
  }

  /**
   * Finance manager, CFO and GM can set which document types an account may create and which factories it works in.
   * Changing role codes stays with the CFO and GM, because roles carry approval authority.
   */
  async setAccess(p: Principal, userId: string, input: { typeCodes: string[]; siteIds: string[]; roleCodes?: string[] | undefined; departmentId?: string | null | undefined }): Promise<void> {
    this.requireAccess(p);
    await withTransaction(this.pool, (tx) => this.applyAccess(tx, p, userId, input));
  }

  /** The grant itself, inside the caller's transaction, so an access-request decision and its grant commit together. */
  async applyAccess(tx: pg.PoolClient, p: Principal, userId: string, input: { typeCodes: string[]; siteIds: string[]; roleCodes?: string[] | undefined; departmentId?: string | null | undefined }): Promise<void> {
    this.requireAccess(p);
    if (input.roleCodes && !can(p, 'admin.userRoles')) throw forbidden('Only a top approver can change approval roles');
    if (input.roleCodes && !input.roleCodes.every((r) => (ALL_ROLES as string[]).includes(r))) throw invalid('Unknown role code', { roleCodes: 'unknown' });
    if (input.roleCodes?.some((r) => r === ROLE.CFO || r === ROLE.GM)) throw invalid('Top approval roles cannot be granted', { roleCodes: 'forbidden' });
    {
      const u = await tx.query(`SELECT 1 FROM users WHERE id = $1 AND status = 'active'`, [userId]);
      if (!u.rows.length) throw notFound('User not found');
      await assertUserInScope(tx, p, userId);
      assertSitesInScope(p, input.siteIds);
      if (input.roleCodes) {
        // Replacing roles drops every role not listed, so CFO and GM holders cannot be touched here (this also keeps the last one in place).
        const top = await tx.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.code IN ('cfo','gm')`, [userId]);
        if (top.rows.length) throw forbidden('Top approval roles cannot be changed here; the last active holder must stay in place');
      }
      if (!can(p, 'admin.userRoles')) {
        // The finance manager sets up ordinary accounts only; people who already approve are managed by the CFO or GM.
        const held = await tx.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.code <> 'standard_user'`, [userId]);
        if (held.rows.length) throw forbidden('Only a top approver can change accounts that hold approval roles');
      }
      const types = await tx.query('SELECT id, code FROM document_types WHERE code = ANY($1) AND enabled', [input.typeCodes]);
      if (types.rows.length !== new Set(input.typeCodes).size) throw invalid('Unknown document type', { typeCodes: 'unknown' });
      const siteIds = [...new Set(input.siteIds)];
      const ok = await tx.query('SELECT count(*)::int AS n FROM sites WHERE id = ANY($1) AND active', [siteIds]);
      if (ok.rows[0].n !== siteIds.length) throw invalid('Unknown or inactive site', { siteIds: 'unknown' });
      const before = await tx.query(
        `SELECT COALESCE((SELECT array_agg(t.code) FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id WHERE g.user_id = $1), '{}') AS types,
                COALESCE((SELECT array_agg(site_id) FROM user_sites WHERE user_id = $1), '{}') AS sites`,
        [userId],
      );
      await tx.query('DELETE FROM user_type_grants WHERE user_id = $1', [userId]);
      for (const t of types.rows) await tx.query('INSERT INTO user_type_grants (user_id, doc_type_id, granted_by) VALUES ($1,$2,$3)', [userId, t.id, p.id]);
      const prevSites = new Set<string>(before.rows[0].sites);
      await tx.query('DELETE FROM user_sites WHERE user_id = $1', [userId]);
      for (const [i, s] of siteIds.entries()) {
        await tx.query('INSERT INTO user_sites (user_id, site_id, is_default, assigned_by) VALUES ($1,$2,$3,$4)', [userId, s, i === 0, p.id]);
      }
      if (input.departmentId !== undefined) {
        if (input.departmentId) {
          const d = await tx.query('SELECT 1 FROM departments WHERE id = $1 AND site_id = ANY($2)', [input.departmentId, siteIds]);
          if (!d.rows.length) throw invalid('The department must belong to one of the granted factories', { departmentId: 'unknown' });
        }
        await tx.query('UPDATE users SET department_id = $2, updated_at = now() WHERE id = $1', [userId, input.departmentId]);
      }
      if (input.roleCodes) {
        await tx.query('DELETE FROM user_roles WHERE user_id = $1', [userId]);
        for (const code of new Set(input.roleCodes)) await tx.query('INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = $2', [userId, code]);
      }
      const gained = input.typeCodes.filter((c) => !(before.rows[0].types as string[]).includes(c));
      if (gained.length > 0 || siteIds.some((x) => !prevSites.has(x))) {
        await this.notifications.insertMany(tx, [{ userId, documentId: null, event: 'access_granted', payload: { typeCodes: input.typeCodes } }]);
      }
      await this.audit.append(tx, {
        actorId: p.id, entity: 'user_access', entityId: userId, action: 'replace',
        before: { typeCodes: before.rows[0].types, siteIds: [...prevSites] },
        after: { typeCodes: input.typeCodes, siteIds, ...(input.roleCodes ? { roleCodes: input.roleCodes } : {}) },
      });
    }
  }

  /** Per-user capability overrides. Managed by whoever holds admin.userRoles (CFO and GM by default). */
  async listCapabilityOverrides(p: Principal, userId: string): Promise<{ key: string; effect: 'allow' | 'deny'; siteId: string | null }[]> {
    if (!can(p, 'admin.userRoles')) throw forbidden('Only a top approver can manage capabilities');
    await assertUserInScope(this.pool, p, userId);
    const r = await this.pool.query('SELECT capability, effect, site_id FROM user_capabilities WHERE user_id = $1 ORDER BY capability, site_id', [userId]);
    return r.rows.map((x) => ({ key: x.capability, effect: x.effect, siteId: x.site_id === GLOBAL_SITE ? null : x.site_id }));
  }

  /** Replaces the user's overrides. Only enforced capabilities can be overridden; CFO and GM accounts and your own account are fixed. An override can be global or limited to one factory. */
  async setCapabilityOverrides(p: Principal, userId: string, overrides: { key: string; effect: 'allow' | 'deny'; siteId?: string | undefined }[]): Promise<void> {
    await withTransaction(this.pool, (tx) => this.applyCapabilityOverrides(tx, p, userId, overrides));
  }

  /** The override replace itself, inside the caller's transaction, so an access-request decision and its grant commit together. */
  async applyCapabilityOverrides(tx: pg.PoolClient, p: Principal, userId: string, overrides: { key: string; effect: 'allow' | 'deny'; siteId?: string | undefined }[]): Promise<void> {
    if (!can(p, 'admin.userRoles')) throw forbidden('Only a top approver can manage capabilities');
    if (userId === p.id) throw forbidden('You cannot change your own capabilities');
    const enforced = new Set(CAPABILITIES.filter((c) => c.enforced).map((c) => c.key as string));
    const pairs = overrides.map((o) => `${o.key}:${o.siteId ?? ''}`);
    if (new Set(pairs).size !== pairs.length || !overrides.every((o) => enforced.has(o.key))) throw invalid('Unknown or not yet enforced capability', { overrides: 'unknown' });
    {
      const u = await tx.query(`SELECT 1 FROM users WHERE id = $1 AND status = 'active'`, [userId]);
      if (!u.rows.length) throw notFound('User not found');
      await assertUserInScope(tx, p, userId);
      assertSitesInScope(p, overrides.map((o) => o.siteId).filter((x): x is string => Boolean(x)));
      const top = await tx.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.code IN ('cfo','gm')`, [userId]);
      if (top.rows.length) throw forbidden('Top approver capabilities cannot be changed');
      const siteIds = [...new Set(overrides.map((o) => o.siteId).filter((s): s is string => Boolean(s)))];
      if (siteIds.length) {
        const ok = await tx.query('SELECT count(*)::int AS n FROM sites WHERE id = ANY($1)', [siteIds]);
        if (ok.rows[0].n !== siteIds.length) throw invalid('Unknown factory', { overrides: 'unknown' });
      }
      const before = await tx.query('SELECT capability, effect, site_id FROM user_capabilities WHERE user_id = $1', [userId]);
      await tx.query('DELETE FROM user_capabilities WHERE user_id = $1', [userId]);
      for (const o of overrides) await tx.query('INSERT INTO user_capabilities (user_id, capability, effect, site_id, set_by) VALUES ($1,$2,$3,$4,$5)', [userId, o.key, o.effect, o.siteId ?? GLOBAL_SITE, p.id]);
      const expand = (rows: { capability: string; effect: string; site_id: string }[]) => rows.map((x) => ({ key: x.capability, effect: x.effect, siteId: x.site_id === GLOBAL_SITE ? null : x.site_id }));
      await this.audit.append(tx, {
        actorId: p.id, entity: 'user_capabilities', entityId: userId, action: 'replace',
        before: { overrides: expand(before.rows) }, after: { overrides: overrides.map((o) => ({ key: o.key, effect: o.effect, siteId: o.siteId ?? null })) },
      });
    }
  }
}
