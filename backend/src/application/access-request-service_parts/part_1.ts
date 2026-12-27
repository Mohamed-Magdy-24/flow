import { conflict, forbidden, invalid } from '../../shared/errors.js';
import { GLOBAL_SITE } from '../../shared/constants.js';
import { can, CAPABILITIES } from '../../domain/capabilities.js';
import { type Principal } from '../../domain/authorization.js';
import { RoleRepository } from '../../infrastructure/repositories/role-repository.js';
import { assertSitesInScope } from '../user-scope.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { AccessRequestService } from './part_0.js';

const __proto_AccessRequestService_approve: AccessRequestService['approve'] = async function(this: AccessRequestService, p: Principal, id: string, edit: { roleCodes?: string[] | undefined; typeCodes?: string[] | undefined; siteIds?: string[] | undefined; capabilityKeys?: string[] | undefined; note?: string | undefined }) {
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
  };
try { AccessRequestService.prototype.approve = __proto_AccessRequestService_approve; } catch { queueMicrotask(() => { AccessRequestService.prototype.approve = __proto_AccessRequestService_approve; }); }

const __proto_AccessRequestService_create: AccessRequestService['create'] = async function(this: AccessRequestService, p: Principal, input: AccessRequestInput) {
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
  };
try { AccessRequestService.prototype.create = __proto_AccessRequestService_create; } catch { queueMicrotask(() => { AccessRequestService.prototype.create = __proto_AccessRequestService_create; }); }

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

export const roleCatalogue = new RoleRepository();

export const ENFORCED_CAPABILITIES = new Set(CAPABILITIES.filter((c) => c.enforced).map((c) => c.key as string));

export const toView = (x: Record<string, unknown>): AccessRequestView => ({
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
