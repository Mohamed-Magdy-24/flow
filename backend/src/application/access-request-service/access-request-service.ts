import { __AccessRequestService_approve as __delegate_AccessRequestService_approve, __AccessRequestService_create as __delegate_AccessRequestService_create, __AccessRequestService_computeGrant as __delegate_AccessRequestService_computeGrant, __AccessRequestService_applyGrant as __delegate_AccessRequestService_applyGrant } from './approval-and-grants.js';
import { ACCESS_REQUESTS_REVIEW_LIMIT, MY_ACCESS_REQUESTS_LIMIT } from '../../shared/constants.js';
import { AccessRequestStatuses } from '../../domain/account-status.js';
import type pg from 'pg';
import { conflict, forbidden, forbiddenBecause, invalid, notFound } from '../../shared/errors.js';
import { can, CAPABILITIES } from '../../domain/capabilities.js';
import { resolveScopeSiteIds, siteScope, type Principal } from '../../domain/authorization.js';
import { assertUserInScope } from '../user-scope.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../../infrastructure/repositories/notification-repository.js';
import type { AccountService } from '../account-service.js';
import { roleCatalogue, ENFORCED_CAPABILITIES, toView } from './approval-and-grants.js';
import type { AccessRequestInput, AccessRequestView, AccessApproveOutcome, AccessEdit, ComputedGrant } from './approval-and-grants.js';
import type { PrivilegeApplier, PrivilegeChangeService } from '../privilege-change-service.js';
import type { PrivilegeChangeRow } from '../../infrastructure/repositories/privilege-change-repository.js';

export class AccessRequestService {
constructor(
     readonly pool: pg.Pool,
     readonly audit: AuditRepository,
     readonly notifications: NotificationRepository,
     readonly accounts: AccountService,
     readonly privilege: PrivilegeChangeService,
  ) {}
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
 async validateAsk(input: AccessRequestInput): Promise<void> {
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
 async requesterSiteIds(db: pg.Pool | pg.PoolClient, userId: string): Promise<string[]> {
    const r = await db.query(
      `SELECT DISTINCT s.id FROM sites s
       WHERE s.id IN (SELECT site_id FROM user_sites WHERE user_id = $1)
          OR s.id IN (SELECT d.site_id FROM users u JOIN departments d ON d.id = u.department_id WHERE u.id = $1)`,
      [userId],
    );
    return r.rows.map((x) => x.id as string);
  }
 async approverIds(db: pg.Pool | pg.PoolClient, siteIds: string[]): Promise<string[]> {
    const r = await db.query(
      `SELECT DISTINCT u.id FROM users u
       WHERE u.status = 'active'
         AND (EXISTS (SELECT 1 FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id
                      WHERE ur.user_id = u.id AND ro.code = ANY('{finance_manager,cfo,gm}'))
              OR EXISTS (SELECT 1 FROM user_capabilities uc WHERE uc.user_id = u.id AND uc.effect = 'allow' AND uc.capability IN ('admin.access', 'admin.userRoles')))
         AND ($1::bool OR cardinality($2::uuid[]) = 0
              OR EXISTS (SELECT 1 FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id WHERE ur.user_id = u.id AND ro.top_approver AND ro.active)
              OR EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = ANY($2::uuid[]))
              OR (EXISTS (SELECT 1 FROM user_capabilities uc WHERE uc.user_id = u.id AND uc.effect = 'allow' AND uc.capability = 'visibility.otherFactories'
                            AND (uc.site_id = '00000000-0000-0000-0000-000000000000' OR uc.site_id = ANY($2::uuid[]))
                            AND (uc.expires_at IS NULL OR uc.expires_at > now()))
                  AND NOT EXISTS (SELECT 1 FROM user_capabilities uc WHERE uc.user_id = u.id AND uc.effect = 'deny' AND uc.capability = 'visibility.otherFactories'
                            AND (uc.site_id = ANY($2::uuid[]))
                            AND (uc.expires_at IS NULL OR uc.expires_at > now()))
                  AND NOT EXISTS (SELECT 1 FROM user_capabilities uc WHERE uc.user_id = u.id AND uc.effect = 'deny' AND uc.capability = 'visibility.otherFactories'
                            AND uc.site_id = '00000000-0000-0000-0000-000000000000'
                            AND (uc.expires_at IS NULL OR uc.expires_at > now())
                            AND NOT EXISTS (SELECT 1 FROM user_capabilities ua WHERE ua.user_id = u.id AND ua.effect = 'allow' AND ua.capability = 'visibility.otherFactories'
                                      AND ua.site_id = ANY($2::uuid[]) AND (ua.expires_at IS NULL OR ua.expires_at > now())))))`,
      [siteIds.length === 0, siteIds],
    );
    return r.rows.map((x) => x.id as string);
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
      await this.audit.append(tx, { actorId: p.id, entity: 'access_request', entityId: id, action: 'cancel', before: { status: AccessRequestStatuses.Pending }, after: { status: AccessRequestStatuses.Cancelled }, siteId: (await this.requesterSiteIds(tx, p.id))[0] ?? null });
    });
  }
 requireApprover(p: Principal): void {
    if (!can(p, 'admin.access') && !can(p, 'admin.userRoles')) throw forbidden('Only the finance manager or a top approver can answer access requests');
  }
async list(p: Principal, status?: string): Promise<{ items: AccessRequestView[]; pending: number }> {
    this.requireApprover(p);
    const resolved = await resolveScopeSiteIds(this.pool, siteScope(p));
    const scope = `($1::bool OR EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = ar.user_id AND us.site_id = ANY($2::uuid[])) OR EXISTS (SELECT 1 FROM departments d JOIN users ru ON ru.department_id = d.id WHERE ru.id = ar.user_id AND d.site_id = ANY($2::uuid[])))`;
    const params: unknown[] = [resolved === null, resolved ?? []];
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
 async loadPending(tx: pg.PoolClient, p: Principal, id: string): Promise<{ userId: string; reason: string; roleCodes: string[]; typeCodes: string[]; siteIds: string[]; capabilityKeys: string[] }> {
    const r = await tx.query(`SELECT * FROM access_requests WHERE id = $1 FOR UPDATE`, [id]);
    if (!r.rows.length) throw notFound('Request not found');
    if (r.rows[0].status !== AccessRequestStatuses.Pending) throw conflict('This request was already answered');
    await assertUserInScope(tx, p, r.rows[0].user_id);
    return { userId: r.rows[0].user_id, reason: r.rows[0].reason, roleCodes: r.rows[0].role_codes ?? [], typeCodes: r.rows[0].type_codes ?? [], siteIds: r.rows[0].site_ids ?? [], capabilityKeys: r.rows[0].capability_keys ?? [] };
  }
async reject(p: Principal, id: string, note: string | undefined): Promise<void> {
    this.requireApprover(p);
    await withTransaction(this.pool, async (tx) => {
      const req = await this.loadPending(tx, p, id);
      if (req.userId === p.id) throw forbiddenBecause('own_request', 'You cannot answer your own access request');
      await tx.query(`UPDATE access_requests SET status = 'rejected', decided_by = $2, decided_at = now(), decision_note = $3 WHERE id = $1`, [id, p.id, note ?? null]);
      await this.audit.append(tx, {
        actorId: p.id, entity: 'access_request', entityId: id, action: 'reject',
        before: { status: AccessRequestStatuses.Pending }, after: { status: AccessRequestStatuses.Rejected, note: note ?? null },
        siteId: (await this.requesterSiteIds(tx, req.userId))[0] ?? null,
      });
      await this.notifications.insertMany(tx, [{ userId: req.userId, documentId: null, event: 'access_request_rejected', payload: { requestId: id, note: note ?? '' } }]);
    });
  }

  approve(p: Principal, id: string, edit: AccessEdit): Promise<AccessApproveOutcome> { return __delegate_AccessRequestService_approve.call(this, p, id, edit); }
  computeGrant(tx: pg.PoolClient, p: Principal, req: { userId: string; roleCodes: string[]; typeCodes: string[]; siteIds: string[]; capabilityKeys: string[] }, edit: AccessEdit): Promise<ComputedGrant> { return __delegate_AccessRequestService_computeGrant.call(this, tx, p, req, edit); }
  applyGrant(tx: pg.PoolClient, p: Principal, id: string, req: { userId: string; roleCodes: string[]; typeCodes: string[]; siteIds: string[]; capabilityKeys: string[] }, grant: ComputedGrant['final'], note: string | undefined): Promise<void> { return __delegate_AccessRequestService_applyGrant.call(this, tx, p, id, req, grant, note); }
  /** What the requester holds now, sorted so the base hash is stable. */
  async currentGrants(tx: pg.PoolClient, userId: string): Promise<{ roles: string[]; types: string[]; sites: string[]; capabilities: { key: string; effect: string; siteId: string | null; departmentId: string | null; expiresAt: string | null }[] }> {
    const cur = await tx.query(
      `SELECT COALESCE((SELECT array_agg(ro.code) FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id WHERE ur.user_id = $1), '{}') AS roles,
              COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = $1), '{}') AS sites,
              COALESCE((SELECT array_agg(tp.code) FROM user_type_grants g JOIN document_types tp ON tp.id = g.doc_type_id WHERE g.user_id = $1), '{}') AS types`,
      [userId],
    );
    const caps = await tx.query(`SELECT capability, effect, site_id, department_id, expires_at FROM user_capabilities WHERE user_id = $1 ORDER BY capability, site_id, department_id`, [userId]);
    const sorted = (a: string[]) => [...a].sort();
    return { roles: sorted(cur.rows[0].roles), types: sorted(cur.rows[0].types), sites: sorted(cur.rows[0].sites), capabilities: caps.rows.map((x) => ({ key: x.capability, effect: x.effect, siteId: x.site_id, departmentId: x.department_id, expiresAt: x.expires_at ? (x.expires_at as Date).toISOString() : null })) };
  }
  async baseSnapshot(tx: pg.PoolClient, id: string): Promise<unknown> {
    const r = await tx.query(`SELECT * FROM access_requests WHERE id = $1 FOR UPDATE`, [id]);
    if (!r.rows.length) return { missing: id };
    const row = r.rows[0];
    return { accessRequest: { id, userId: row.user_id, status: row.status, roleCodes: [...(row.role_codes ?? [])].sort(), typeCodes: [...(row.type_codes ?? [])].sort(), siteIds: [...(row.site_ids ?? [])].sort(), capabilityKeys: [...(row.capability_keys ?? [])].sort() }, current: await this.currentGrants(tx, row.user_id) };
  }
  /** How an approved beyond-the-ask grant lands: fresh checker, base re-read, apply as maker. */
  privilegeApplier(): PrivilegeApplier {
    return {
      checkerCapabilities: (row: PrivilegeChangeRow) => {
        const grant = (row.payload as { grant?: ComputedGrant['final'] }).grant;
        return grant?.roleCodes?.length || grant?.capabilityKeys.length ? ['admin.userRoles'] : ['admin.access', 'admin.userRoles'];
      },
      assertChecker: async (tx, checker, row) => {
        this.requireApprover(checker);
        if (row.beneficiaryUserId) await assertUserInScope(tx, checker, row.beneficiaryUserId);
      },
      currentBase: (tx, row) => this.baseSnapshot(tx, row.targetId!),
      apply: async (tx, maker, row) => {
        const payload = row.payload as { accessRequestId: string; grant: ComputedGrant['final']; note?: string | null };
        const req = await this.loadPending(tx, maker, payload.accessRequestId);
        if (req.userId === maker.id) throw forbiddenBecause('own_request', 'You cannot answer your own access request');
        await this.applyGrant(tx, maker, payload.accessRequestId, req, payload.grant, payload.note ?? undefined);
        return { accessRequestId: payload.accessRequestId, granted: payload.grant };
      },
    };
  }
  create(p: Principal, input: AccessRequestInput): Promise<{ id: string }> { return __delegate_AccessRequestService_create.call(this, p, input); }
}

