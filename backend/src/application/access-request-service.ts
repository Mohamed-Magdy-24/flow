import { ACCESS_REQUESTS_REVIEW_LIMIT, MY_ACCESS_REQUESTS_LIMIT } from '../shared/constants.js';
import type pg from 'pg';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { GLOBAL_SITE } from '../shared/constants.js';
import { can, CAPABILITIES } from '../domain/capabilities.js';
import { visibleSiteIds, type Principal } from '../domain/authorization.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import { assertSitesInScope, assertUserInScope } from './user-scope.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { AccountService } from './account-service.js';

export interface AccessRequestInput {
  reason: string;
  roleCodes: string[];
  typeCodes: string[];
  siteIds: string[];
  capabilityKeys: string[];
}

export interface AccessRequestView {
  id: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  reason: string;
  roleCodes: string[];
  typeCodes: string[];
  siteIds: string[];
  capabilityKeys: string[];
  decisionNote: string | null;
  granted: unknown;
  createdAt: string;
  decidedAt: string | null;
  requester?: { id: string; publicId: string; fullName: string; email: string; jobTitle: string | null; hasAvatar: boolean; roleCodes: string[]; siteIds: string[]; siteCodes: string[]; typeCodes: string[]; departmentId: string | null; departmentNameEn: string | null; departmentNameAr: string | null };
  decidedByName?: string | null;
}

/** Roles nobody can ask for or grant through a request: every claimed (single-instance) role.
    Those are claimed at sign-up, or assigned by a top approver who can see the claim is free.
    Which roles are claimed is catalogue data (roles.claim_scope), read per request. */
const roleCatalogue = new RoleRepository();
const ENFORCED_CAPABILITIES = new Set(CAPABILITIES.filter((c) => c.enforced).map((c) => c.key as string));

const toView = (x: Record<string, unknown>): AccessRequestView => ({
  id: x.id as string,
  status: x.status as AccessRequestView['status'],
  reason: x.reason as string,
  roleCodes: (x.role_codes as string[]) ?? [],
  typeCodes: (x.type_codes as string[]) ?? [],
  siteIds: (x.site_ids as string[]) ?? [],
  capabilityKeys: (x.capability_keys as string[]) ?? [],
  decisionNote: (x.decision_note as string | null) ?? null,
  granted: x.granted ?? null,
  createdAt: (x.created_at as Date).toISOString(),
  decidedAt: x.decided_at ? (x.decided_at as Date).toISOString() : null,
  ...(x.requester_id
    ? {
        requester: {
          id: x.requester_id as string,
          publicId: x.requester_public_id as string,
          fullName: x.requester_name as string,
          email: x.requester_email as string,
          jobTitle: (x.requester_job_title as string | null) ?? null,
          hasAvatar: x.requester_has_avatar === true,
          roleCodes: (x.requester_roles as string[]) ?? [],
          siteIds: (x.requester_sites as string[]) ?? [],
          siteCodes: (x.requester_site_codes as string[]) ?? [],
          typeCodes: (x.requester_types as string[]) ?? [],
          departmentId: (x.requester_department_id as string | null) ?? null,
          departmentNameEn: (x.requester_department_en as string | null) ?? null,
          departmentNameAr: (x.requester_department_ar as string | null) ?? null,
        },
      }
    : {}),
  decidedByName: (x.decided_by_name as string | null) ?? null,
});

/**
 * Access requests. A person asks for what the grant screens can give (position roles except CFO/GM,
 * factories, document types, enforced capabilities). The approvers are exactly the accounts that can
 * already grant: admin.access (finance manager, CFO, GM), and admin.userRoles when roles or capabilities
 * are part of the grant. No request can lift anyone above what the approver may give.
 */
export class AccessRequestService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly notifications: NotificationRepository,
    private readonly accounts: AccountService,
  ) {}

  /** What the request form may offer, for any signed-in account: the same choices the grant screens use. */
  async options(): Promise<{ roles: string[]; types: { code: string; nameEn: string; nameAr: string }[]; sites: { id: string; code: string; nameEn: string; nameAr: string }[]; capabilities: { key: string; area: string }[] }> {
    const t = await this.pool.query('SELECT code, name_en, name_ar FROM document_types WHERE enabled ORDER BY code');
    const s = await this.pool.query('SELECT id, code, name_en, name_ar FROM sites WHERE active ORDER BY code');
    return {
      roles: (await roleCatalogue.listActive(this.pool)).filter((r) => r.claimScope === 'none').map((r) => r.code),
      types: t.rows.map((x) => ({ code: x.code, nameEn: x.name_en, nameAr: x.name_ar })),
      sites: s.rows.map((x) => ({ id: x.id, code: x.code, nameEn: x.name_en, nameAr: x.name_ar })),
      capabilities: CAPABILITIES.filter((c) => c.enforced).map((c) => ({ key: c.key, area: c.area })),
    };
  }

  private async validateAsk(input: AccessRequestInput): Promise<void> {
    if (input.roleCodes.length) {
      const catalogue = await roleCatalogue.mapByCodes(this.pool, input.roleCodes);
      if (input.roleCodes.some((r) => { const role = catalogue.get(r); return !role || !role.active || role.claimScope !== 'none'; }))
        throw invalid('This role cannot be requested', { roleCodes: 'forbidden' });
    }
    if (input.capabilityKeys.some((k) => !ENFORCED_CAPABILITIES.has(k))) throw invalid('Unknown or not yet enforced capability', { capabilityKeys: 'unknown' });
    if (!input.roleCodes.length && !input.typeCodes.length && !input.siteIds.length && !input.capabilityKeys.length) throw invalid('Choose at least one role, factory, document type or capability', { request: 'empty' });
    if (input.typeCodes.length) {
      const t = await this.pool.query('SELECT count(*)::int AS n FROM document_types WHERE code = ANY($1) AND enabled', [input.typeCodes]);
      if (t.rows[0].n !== new Set(input.typeCodes).size) throw invalid('Unknown document type', { typeCodes: 'unknown' });
    }
    if (input.siteIds.length) {
      const s = await this.pool.query('SELECT count(*)::int AS n FROM sites WHERE id = ANY($1) AND active', [input.siteIds]);
      if (s.rows[0].n !== new Set(input.siteIds).size) throw invalid('Unknown or inactive factory', { siteIds: 'unknown' });
    }
  }

  /** The factories the requester belongs to today, through grants or their department. */
  private async requesterSiteIds(db: pg.Pool | pg.PoolClient, userId: string): Promise<string[]> {
    const r = await db.query(
      `SELECT DISTINCT s.id FROM sites s
       WHERE s.id IN (SELECT site_id FROM user_sites WHERE user_id = $1)
          OR s.id IN (SELECT d.site_id FROM users u JOIN departments d ON d.id = u.department_id WHERE u.id = $1)`,
      [userId],
    );
    return r.rows.map((x) => x.id as string);
  }

  /** The accounts that may decide a request from these factories: holders of admin.access or admin.userRoles who see the factory (CFO/GM see all). */
  private async approverIds(db: pg.Pool | pg.PoolClient, siteIds: string[]): Promise<string[]> {
    const r = await db.query(
      `SELECT DISTINCT u.id FROM users u
       WHERE u.status = 'active'
         AND (EXISTS (SELECT 1 FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id
                      WHERE ur.user_id = u.id AND ro.code = ANY('{finance_manager,cfo,gm}'))
              OR EXISTS (SELECT 1 FROM user_capabilities uc WHERE uc.user_id = u.id AND uc.effect = 'allow' AND uc.capability IN ('admin.access', 'admin.userRoles')))
         AND ($1::bool OR cardinality($2::uuid[]) = 0
              OR EXISTS (SELECT 1 FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id WHERE ur.user_id = u.id AND ro.top_approver AND ro.active)
              OR EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = ANY($2::uuid[]))
              OR EXISTS (SELECT 1 FROM user_capabilities uc WHERE uc.user_id = u.id AND uc.effect = 'allow' AND uc.capability = 'visibility.otherFactories'))`,
      [siteIds.length === 0, siteIds],
    );
    return r.rows.map((x) => x.id as string);
  }

  async create(p: Principal, input: AccessRequestInput): Promise<{ id: string }> {
    await this.validateAsk(input);
    try {
      return await withTransaction(this.pool, async (tx) => {
        const r = await tx.query(
          `INSERT INTO access_requests (user_id, reason, role_codes, type_codes, site_ids, capability_keys) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [p.id, input.reason.trim(), [...new Set(input.roleCodes)], [...new Set(input.typeCodes)], [...new Set(input.siteIds)], [...new Set(input.capabilityKeys)]],
        );
        const id = r.rows[0].id as string;
        const sites = await this.requesterSiteIds(tx, p.id);
        await this.audit.append(tx, {
          actorId: p.id, entity: 'access_request', entityId: id, action: 'create',
          before: null,
          after: { reason: input.reason.trim(), roleCodes: input.roleCodes, typeCodes: input.typeCodes, siteIds: input.siteIds, capabilityKeys: input.capabilityKeys },
          siteId: input.siteIds[0] ?? sites[0] ?? null,
        });
        const me = await tx.query('SELECT full_name FROM users WHERE id = $1', [p.id]);
        const approvers = (await this.approverIds(tx, sites)).filter((x) => x !== p.id);
        if (approvers.length) {
          await this.notifications.insertMany(tx, approvers.map((userId) => ({ userId, documentId: null, event: 'access_request_submitted', payload: { requestId: id, senderName: me.rows[0].full_name } })));
        }
        return { id };
      });
    } catch (e) {
      if (typeof e === 'object' && e !== null && (e as { code?: string }).code === '23505') throw conflict('You already have a request waiting for an answer');
      throw e;
    }
  }

  async mine(p: Principal): Promise<AccessRequestView[]> {
    const r = await this.pool.query(
      `SELECT ar.*, du.full_name AS decided_by_name FROM access_requests ar LEFT JOIN users du ON du.id = ar.decided_by WHERE ar.user_id = $1 ORDER BY ar.created_at DESC LIMIT ${MY_ACCESS_REQUESTS_LIMIT}`,
      [p.id],
    );
    return r.rows.map(toView);
  }

  async cancel(p: Principal, id: string): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const r = await tx.query(`UPDATE access_requests SET status = 'cancelled', decided_at = now() WHERE id = $1 AND user_id = $2 AND status = 'pending' RETURNING id`, [id, p.id]);
      if (!r.rows.length) throw conflict('This request is no longer waiting for an answer');
      await this.audit.append(tx, { actorId: p.id, entity: 'access_request', entityId: id, action: 'cancel', before: { status: 'pending' }, after: { status: 'cancelled' }, siteId: (await this.requesterSiteIds(tx, p.id))[0] ?? null });
    });
  }

  private requireApprover(p: Principal): void {
    if (!can(p, 'admin.access') && !can(p, 'admin.userRoles')) throw forbidden('Only the finance manager or a top approver can answer access requests');
  }

  /** The approver inbox: pending first, scoped to the factories the approver can see; CFO and GM see all. */
  async list(p: Principal, status?: string): Promise<{ items: AccessRequestView[]; pending: number }> {
    this.requireApprover(p);
    const vis = visibleSiteIds(p);
    const scope = `($1::bool OR EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = ar.user_id AND us.site_id = ANY($2::uuid[])) OR EXISTS (SELECT 1 FROM departments d JOIN users ru ON ru.department_id = d.id WHERE ru.id = ar.user_id AND d.site_id = ANY($2::uuid[])))`;
    const params: unknown[] = [vis === 'all', vis === 'all' ? [] : [...vis]];
    const r = await this.pool.query(
      `SELECT ar.*, u.id AS requester_id, u.public_id AS requester_public_id, u.full_name AS requester_name, u.email AS requester_email, u.department_id AS requester_department_id,
         u.job_title AS requester_job_title, u.avatar IS NOT NULL AS requester_has_avatar,
         d.name_en AS requester_department_en, d.name_ar AS requester_department_ar,
         COALESCE((SELECT array_agg(ro.code) FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id WHERE ur.user_id = u.id), '{}') AS requester_roles,
         COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = u.id), '{}') AS requester_sites,
         COALESCE((SELECT array_agg(sc.code ORDER BY sc.code) FROM user_sites us JOIN sites sc ON sc.id = us.site_id WHERE us.user_id = u.id), '{}') AS requester_site_codes,
         COALESCE((SELECT array_agg(tp.code) FROM user_type_grants g JOIN document_types tp ON tp.id = g.doc_type_id WHERE g.user_id = u.id), '{}') AS requester_types,
         du.full_name AS decided_by_name
       FROM access_requests ar JOIN users u ON u.id = ar.user_id LEFT JOIN departments d ON d.id = u.department_id LEFT JOIN users du ON du.id = ar.decided_by
       WHERE ${scope} ${status ? 'AND ar.status = $3' : ''}
       ORDER BY CASE WHEN ar.status = 'pending' THEN 0 ELSE 1 END, ar.created_at DESC LIMIT ${ACCESS_REQUESTS_REVIEW_LIMIT}`,
      status ? [...params, status] : params,
    );
    const c = await this.pool.query(`SELECT count(*)::int AS n FROM access_requests ar WHERE ar.status = 'pending' AND ${scope}`, params);
    return { items: r.rows.map(toView), pending: c.rows[0].n as number };
  }

  /** The requester row, locked, plus the checks every decision needs. */
  private async loadPending(tx: pg.PoolClient, p: Principal, id: string): Promise<{ userId: string; reason: string; roleCodes: string[]; typeCodes: string[]; siteIds: string[]; capabilityKeys: string[] }> {
    const r = await tx.query(`SELECT * FROM access_requests WHERE id = $1 FOR UPDATE`, [id]);
    if (!r.rows.length) throw notFound('Request not found');
    if (r.rows[0].status !== 'pending') throw conflict('This request was already answered');
    await assertUserInScope(tx, p, r.rows[0].user_id);
    return { userId: r.rows[0].user_id, reason: r.rows[0].reason, roleCodes: r.rows[0].role_codes ?? [], typeCodes: r.rows[0].type_codes ?? [], siteIds: r.rows[0].site_ids ?? [], capabilityKeys: r.rows[0].capability_keys ?? [] };
  }

  /**
   * Approves as asked (the default) or with an edited grant. The grant, the decision, the audit entry
   * and the requester's notification commit in one transaction, so the new access works the moment
   * the answer lands. Roles and capabilities need admin.userRoles; factories stay inside the approver's scope.
   */
  async approve(p: Principal, id: string, edit: { roleCodes?: string[] | undefined; typeCodes?: string[] | undefined; siteIds?: string[] | undefined; capabilityKeys?: string[] | undefined; note?: string | undefined }): Promise<void> {
    this.requireApprover(p);
    await withTransaction(this.pool, async (tx) => {
      const req = await this.loadPending(tx, p, id);
      const cur = await tx.query(
        `SELECT COALESCE((SELECT array_agg(ro.code) FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id WHERE ur.user_id = $1), '{}') AS roles,
                COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = $1), '{}') AS sites,
                COALESCE((SELECT array_agg(tp.code) FROM user_type_grants g JOIN document_types tp ON tp.id = g.doc_type_id WHERE g.user_id = $1), '{}') AS types`,
        [req.userId],
      );
      const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];
      const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
      // As asked means "added to what the account already has"; an edited grant is the full final set.
      // An edit that keeps the current roles is no role change, so a finance manager can grant the rest.
      let roleCodes = edit.roleCodes ?? (req.roleCodes.length ? union(cur.rows[0].roles, req.roleCodes) : undefined);
      if (roleCodes && sameSet(roleCodes, cur.rows[0].roles as string[])) roleCodes = undefined;
      const typeCodes = edit.typeCodes ?? union(cur.rows[0].types, req.typeCodes);
      const siteIds = edit.siteIds ?? union(cur.rows[0].sites, req.siteIds);
      const capabilityKeys = edit.capabilityKeys ?? req.capabilityKeys;
      if ((roleCodes?.length || capabilityKeys.length) && !can(p, 'admin.userRoles')) throw forbidden('Only a top approver can grant roles and capabilities');
      if (capabilityKeys.some((k) => !ENFORCED_CAPABILITIES.has(k))) throw invalid('Unknown or not yet enforced capability', { capabilityKeys: 'unknown' });
      // A request that grants create without naming a type can never be granted: the rule the grant builds
      // has to name the type it creates in, and the guard that enforces that fires inside the transaction,
      // which surfaced as a 500 with the whole approval rolled back. Refused here, in the guard's own words.
      // Creating a document is granted by giving the account a document type, not by granting the capability:
      // the rule this grant builds is a factory-wide one with no type in it, and the guard refuses that
      // whatever types the request names - measured, not assumed: a request naming a type still fails the
      // same way. So the capability is refused here, in words, before anything is written.
      if (capabilityKeys.includes('documents.create')) {
        throw invalid('Creating a document is granted by giving the account a document type, not by granting documents.create: that grant cannot name the type it creates in.', { capabilityKeys: 'documents.create' });
      }
      assertSitesInScope(p, siteIds);
      await this.accounts.applyAccess(tx, p, req.userId, { typeCodes, siteIds, ...(roleCodes ? { roleCodes } : {}) });
      if (capabilityKeys.length) {
        const existing = await tx.query(`SELECT capability, effect, site_id, department_id, expires_at FROM user_capabilities WHERE user_id = $1 AND (expires_at IS NULL OR expires_at > now())`, [req.userId]);
        const merged: { key: string; effect: 'allow' | 'deny'; siteId?: string; departmentId?: string; expiresAt?: string }[] = existing.rows.map((x) => ({
          key: x.capability, effect: x.effect,
          ...(x.site_id && x.site_id !== GLOBAL_SITE ? { siteId: x.site_id as string } : {}),
          ...(x.department_id && x.department_id !== GLOBAL_SITE ? { departmentId: x.department_id as string } : {}),
          ...(x.expires_at ? { expiresAt: (x.expires_at as Date).toISOString() } : {}),
        }));
        for (const k of capabilityKeys) if (!merged.some((m) => m.key === k)) merged.push({ key: k, effect: 'allow' });
        await this.accounts.applyCapabilityOverrides(tx, p, req.userId, merged);
      }
      const granted = { ...(roleCodes ? { roleCodes } : {}), typeCodes, siteIds, capabilityKeys };
      await tx.query(`UPDATE access_requests SET status = 'approved', decided_by = $2, decided_at = now(), decision_note = $3, granted = $4 WHERE id = $1`, [id, p.id, edit.note ?? null, JSON.stringify(granted)]);
      await this.audit.append(tx, {
        actorId: p.id, entity: 'access_request', entityId: id, action: 'approve',
        before: { status: 'pending', roleCodes: req.roleCodes, typeCodes: req.typeCodes, siteIds: req.siteIds, capabilityKeys: req.capabilityKeys },
        after: { status: 'approved', granted },
        siteId: siteIds[0] ?? (await this.requesterSiteIds(tx, req.userId))[0] ?? null,
      });
      await this.notifications.insertMany(tx, [{ userId: req.userId, documentId: null, event: 'access_request_approved', payload: { requestId: id, typeCodes, roleCodes: roleCodes ?? [], note: edit.note ?? '' } }]);
    });
  }

  async reject(p: Principal, id: string, note: string | undefined): Promise<void> {
    this.requireApprover(p);
    await withTransaction(this.pool, async (tx) => {
      const req = await this.loadPending(tx, p, id);
      await tx.query(`UPDATE access_requests SET status = 'rejected', decided_by = $2, decided_at = now(), decision_note = $3 WHERE id = $1`, [id, p.id, note ?? null]);
      await this.audit.append(tx, {
        actorId: p.id, entity: 'access_request', entityId: id, action: 'reject',
        before: { status: 'pending' }, after: { status: 'rejected', note: note ?? null },
        siteId: (await this.requesterSiteIds(tx, req.userId))[0] ?? null,
      });
      await this.notifications.insertMany(tx, [{ userId: req.userId, documentId: null, event: 'access_request_rejected', payload: { requestId: id, note: note ?? '' } }]);
    });
  }
}
