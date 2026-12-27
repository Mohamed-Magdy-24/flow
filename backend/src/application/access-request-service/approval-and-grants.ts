import { conflict, forbidden, invalid } from '../../shared/errors.js';
import { GLOBAL_SITE } from '../../shared/constants.js';
import { can, CAPABILITIES } from '../../domain/capabilities.js';
import { type Principal } from '../../domain/authorization.js';
import { RoleRepository } from '../../infrastructure/repositories/role-repository.js';
import { assertSitesInScope } from '../user-scope.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { AccessRequestService } from './access-request-service.js';
import { classifyPrivilegeChange } from '../../domain/privilege-change/classify.js';
import { AccessRequestStatuses, type AccessRequestStatus } from '../../domain/account-status.js';
import { PrivilegeOutcomeStatus } from '../privilege-outcome.js';
import type pg from 'pg';

export interface AccessEdit { roleCodes?: string[] | undefined; typeCodes?: string[] | undefined; siteIds?: string[] | undefined; capabilityKeys?: string[] | undefined; note?: string | undefined }
export type AccessApproveOutcome =
  | { status: typeof PrivilegeOutcomeStatus.Applied }
  | { status: typeof PrivilegeOutcomeStatus.Pending; privilegeChangeRequestId: string; classification: string; reasons: readonly string[]; selfBenefit: boolean; lockoutRisk: boolean };
export interface ComputedGrant {
  final: { roleCodes?: string[]; typeCodes: string[]; siteIds: string[]; capabilityKeys: string[] };
  additions: { roleCodes: string[]; typeCodes: string[]; siteIds: string[]; capabilityKeys: string[] };
  removals: { roleCodes: string[]; typeCodes: string[]; siteIds: string[]; capabilityKeys: string[] };
}

type PendingReq = { userId: string; roleCodes: string[]; typeCodes: string[]; siteIds: string[]; capabilityKeys: string[] };

export const __AccessRequestService_approve: AccessRequestService['approve'] = async function(this: AccessRequestService, p: Principal, id: string, edit: AccessEdit) {
    this.requireApprover(p);
    return withTransaction(this.pool, async (tx) => {
      const req = await this.loadPending(tx, p, id);
      // Maker-checker: the requester is the maker, so they can never be the checker.
      if (req.userId === p.id) throw forbidden('You cannot approve your own access request');
      const computed = await this.computeGrant(tx, p, req, edit);
      const classification = classifyPrivilegeChange({
        kind: 'access-request', makerId: p.id, requesterId: req.userId,
        asked: { roleCodes: req.roleCodes, typeCodes: req.typeCodes, siteIds: req.siteIds, capabilityKeys: req.capabilityKeys },
        grantedAdditions: computed.additions, removals: computed.removals,
      });
      if (classification.decision === 'pending') {
        // Beyond the ask, the approver becomes the maker of the excess: a second
        // checker decides, and the request stays pending until they do.
        const requestId = await this.privilege.proposeTx(tx, {
          kind: 'access-request', operation: 'approve', makerId: p.id, targetId: id, classification,
          beneficiaryUserId: req.userId, subject: { kind: 'person', userId: req.userId },
          payload: { accessRequestId: id, edit, grant: computed.final, note: edit.note ?? null },
          baseSnapshot: await this.baseSnapshot(tx, id),
        });
        return { status: PrivilegeOutcomeStatus.Pending, privilegeChangeRequestId: requestId, classification: classification.classification, reasons: classification.reasons, selfBenefit: classification.selfBenefit, lockoutRisk: classification.lockoutRisk };
      }
      await this.applyGrant(tx, p, id, req, computed.final, edit.note);
      return { status: PrivilegeOutcomeStatus.Applied };
    });
  };

export const __AccessRequestService_computeGrant: AccessRequestService['computeGrant'] = async function(this: AccessRequestService, tx: pg.PoolClient, p: Principal, req: PendingReq, edit: AccessEdit) {
      const cur = await this.currentGrants(tx, req.userId);
      const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];
      const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
      // As asked means "added to what the account already has"; an edited grant is the full final set.
      // An edit that keeps the current roles is no role change, so a finance manager can grant the rest.
      let roleCodes = edit.roleCodes ?? (req.roleCodes.length ? union(cur.roles, req.roleCodes) : undefined);
      if (roleCodes && sameSet(roleCodes, cur.roles)) roleCodes = undefined;
      const typeCodes = edit.typeCodes ?? union(cur.types, req.typeCodes);
      const siteIds = edit.siteIds ?? union(cur.sites, req.siteIds);
      const capabilityKeys = edit.capabilityKeys ?? req.capabilityKeys;
      if ((roleCodes?.length || capabilityKeys.length) && !can(p, 'admin.userRoles')) throw forbidden('Only a top approver can grant roles and capabilities');
      if (capabilityKeys.some((k) => !ENFORCED_CAPABILITIES.has(k))) throw invalid('Unknown or not yet enforced capability', { capabilityKeys: 'unknown' });
      // Creating a document is granted by giving the account a document type, not by granting the
      // capability: the rule that grant builds cannot name the type it creates in, so it is refused
      // here, in words, before anything is written (measured, not assumed).
      if (capabilityKeys.includes('documents.create')) {
        throw invalid('Creating a document is granted by giving the account a document type, not by granting documents.create: that grant cannot name the type it creates in.', { capabilityKeys: 'documents.create' });
      }
      assertSitesInScope(p, siteIds);
      // Validate the whole grant now: a beyond-the-ask proposal must not store a
      // grant the apply would refuse (top roles, unknown types or factories).
      if (roleCodes) {
        const catalogue = await roleCatalogue.mapByCodes(tx, roleCodes);
        if (!roleCodes.every((r) => catalogue.get(r)?.active)) throw invalid('Unknown role code', { roleCodes: 'unknown' });
        if (roleCodes.some((r) => catalogue.get(r)?.adminGrantOnly)) throw invalid('Top approval roles cannot be granted', { roleCodes: 'forbidden' });
      }
      const known = async (sql: string, values: string[]) => (await tx.query(sql, [values])).rows[0].n === new Set(values).size;
      if (typeCodes.length && !(await known('SELECT count(*)::int AS n FROM document_types WHERE code = ANY($1) AND enabled', typeCodes))) throw invalid('Unknown document type', { typeCodes: 'unknown' });
      if (siteIds.length && !(await known('SELECT count(*)::int AS n FROM sites WHERE id = ANY($1) AND active', siteIds))) throw invalid('Unknown or inactive location', { siteIds: 'unknown' });
      const added = (final: string[], current: string[]) => final.filter((x) => !current.includes(x));
      const removed = (final: string[], current: string[]) => current.filter((x) => !final.includes(x));
      const heldCaps = cur.capabilities.filter((c) => c.effect === 'allow').map((c) => c.key);
      return {
        final: { ...(roleCodes ? { roleCodes } : {}), typeCodes, siteIds, capabilityKeys },
        additions: { roleCodes: roleCodes ? added(roleCodes, cur.roles) : [], typeCodes: added(typeCodes, cur.types), siteIds: added(siteIds, cur.sites), capabilityKeys: capabilityKeys.filter((k) => !heldCaps.includes(k)) },
        removals: { roleCodes: roleCodes ? removed(roleCodes, cur.roles) : [], typeCodes: removed(typeCodes, cur.types), siteIds: removed(siteIds, cur.sites), capabilityKeys: [] },
      };
  };

export const __AccessRequestService_applyGrant: AccessRequestService['applyGrant'] = async function(this: AccessRequestService, tx: pg.PoolClient, p: Principal, id: string, req: PendingReq, grant: ComputedGrant['final'], note: string | undefined) {
      const { roleCodes, typeCodes, siteIds, capabilityKeys } = grant;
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
      await tx.query(`UPDATE access_requests SET status = 'approved', decided_by = $2, decided_at = now(), decision_note = $3, granted = $4 WHERE id = $1`, [id, p.id, note ?? null, JSON.stringify(granted)]);
      await this.audit.append(tx, { actorId: p.id, entity: 'access_request', entityId: id, action: 'approve', before: { status: AccessRequestStatuses.Pending, roleCodes: req.roleCodes, typeCodes: req.typeCodes, siteIds: req.siteIds, capabilityKeys: req.capabilityKeys }, after: { status: AccessRequestStatuses.Approved, granted }, siteId: siteIds[0] ?? (await this.requesterSiteIds(tx, req.userId))[0] ?? null });
      await this.notifications.insertMany(tx, [{ userId: req.userId, documentId: null, event: 'access_request_approved', payload: { requestId: id, typeCodes, roleCodes: roleCodes ?? [], note: note ?? '' } }]);
  };

export const __AccessRequestService_create: AccessRequestService['create'] = async function(this: AccessRequestService, p: Principal, input: AccessRequestInput) {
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

export interface AccessRequestInput {
  reason: string;
  roleCodes: string[];
  typeCodes: string[];
  siteIds: string[];
  capabilityKeys: string[];
}

export interface AccessRequestView {
  id: string; status: AccessRequestStatus; reason: string;
  roleCodes: string[]; typeCodes: string[]; siteIds: string[]; capabilityKeys: string[];
  decisionNote: string | null; granted: unknown; createdAt: string; decidedAt: string | null;
  requester?: { id: string; publicId: string; fullName: string; email: string; jobTitle: string | null; hasAvatar: boolean; roleCodes: string[]; siteIds: string[]; siteCodes: string[]; typeCodes: string[]; departmentId: string | null; departmentNameEn: string | null; departmentNameAr: string | null };
  decidedByName?: string | null;
}

export const roleCatalogue = new RoleRepository();

export const ENFORCED_CAPABILITIES = new Set(CAPABILITIES.filter((c) => c.enforced).map((c) => c.key as string));

export const toView = (x: {[key: string]: unknown}): AccessRequestView => ({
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
