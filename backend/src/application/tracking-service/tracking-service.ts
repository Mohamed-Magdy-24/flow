import { __TrackingService_workload as __delegate_TrackingService_workload, __TrackingService_trail as __delegate_TrackingService_trail, __TrackingService_setPaper as __delegate_TrackingService_setPaper, __TrackingService_stuck as __delegate_TrackingService_stuck, __TrackingService_receiveFromFactory as __delegate_TrackingService_receiveFromFactory, __TrackingService_paperFacts as __delegate_TrackingService_paperFacts } from './workload-trail-and-movement.js';
import type pg from 'pg';
import type { StuckOptions } from './workload-trail-and-movement.js';
import type { Principal } from '../../domain/authorization.js';
import { hasSiteAccess, resolveScopeSiteIds, scopeAllowsSite, siteScope } from '../../domain/authorization.js';
import { assertCanSend, cleanMovementNote } from '../../domain/movement.js';
import { can } from '../../domain/capabilities.js';
import type { PaperFacts } from '../../domain/rules/condition.js';
import { holdsPaperRight, PAPER_PERMISSION, paperRouteTargets } from '../../domain/paper-permissions.js';
import { transferDecision } from '../../domain/factory-binding.js';
import { forbidden, invalid, notFound } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { UserRepository } from '../../infrastructure/repositories/user-repository.js';
import type { DocumentMovementRepository, MovementRow, PaperPlace } from '../../infrastructure/repositories/document-movement-repository.js';
import type { DocumentReadService } from '../document-read-service.js';
import type { NotificationRepository } from '../../infrastructure/repositories/notification-repository.js';
import type { PaperState, StuckRow } from './workload-trail-and-movement.js';
import type { MovementTargets, HolderLoad, TrailEvent } from './tracking-types.js';

export class TrackingService {
constructor(
     readonly pool: pg.Pool,
     readonly documents: DocumentReadService,
     readonly users: UserRepository,
     readonly audit: AuditRepository,
     readonly movementRepo: DocumentMovementRepository,
     readonly notifications: NotificationRepository,
  ) {}
 async scope(p: Principal): Promise<string[] | null> {
    if (!can(p, 'tracking.view')) throw forbidden('Paper tracking is not enabled for your account');
    const vis = siteScope(p);
    // Other factories need tracking.crossSite; without it the view stays on the
    // account's own factories that no deny closes.
    if (!can(p, 'tracking.crossSite')) return p.siteIds.filter((id) => scopeAllowsSite(vis, id));
    return resolveScopeSiteIds(this.pool, vis);
  }
 async documentSite(p: Principal, documentId: string): Promise<string> {
    const sites = await this.scope(p);
    const doc = await this.pool.query('SELECT site_id FROM documents WHERE id = $1', [documentId]);
    const siteId = doc.rows[0]?.site_id as string | undefined;
    if (!siteId || (sites !== null && !sites.includes(siteId))) throw notFound('Document not found');
    return siteId;
  }
 async paperPlace(p: Principal, documentId: string): Promise<PaperPlace> {
    const sites = await this.scope(p);
    const place = await this.movementRepo.place(this.pool, documentId);
    if (!place) throw notFound('Document not found');
    const visible = (siteId: string) => sites === null || sites.includes(siteId);
    if (!visible(place.creationSiteId) && !visible(place.currentSiteId)) throw notFound('Document not found');
    return place;
  }
async movements(p: Principal, documentId: string): Promise<MovementRow[]> {
    await this.paperPlace(p, documentId);
    return this.movementRepo.list(this.pool, documentId);
  }
async movementTargets(p: Principal, documentId: string): Promise<MovementTargets> {
    const place = await this.paperPlace(p, documentId);
    const reachable = paperRouteTargets(p, place.currentSiteId).filter((siteId) => hasSiteAccess(p, siteId));
    const ids = [...new Set(reachable)];
    if (ids.length === 0) return { currentSiteId: place.currentSiteId, currentSiteCode: place.currentSiteCode, items: [] };
    const r = await this.pool.query('SELECT id, code, name_en, name_ar FROM sites WHERE active AND id = ANY($1::uuid[]) ORDER BY code', [ids]);
    return {
      currentSiteId: place.currentSiteId,
      currentSiteCode: place.currentSiteCode,
      items: r.rows.map((x) => ({ id: x.id as string, code: x.code as string, nameEn: x.name_en as string, nameAr: x.name_ar as string })),
    };
  }
async sendToFactory(p: Principal, documentId: string, toSiteId: string, note: string | null | undefined): Promise<{ id: string }> {
    const place = await this.paperPlace(p, documentId);
    if (!hasSiteAccess(p, toSiteId)) throw forbidden('That factory is outside your access');
    const target = await this.pool.query('SELECT 1 FROM sites WHERE id = $1 AND active', [toSiteId]);
    if (target.rows.length === 0) throw notFound('Unknown factory');
    assertCanSend(await this.movementRepo.open(this.pool, documentId), place.currentSiteId, toSiteId);
    // Who may send a paper from this factory to that one is a per-person route right, not a role,
    // and the factory it is sent from is the one the paper is in.
    if (!holdsPaperRight(p, PAPER_PERMISSION.send, place.currentSiteId, toSiteId)) {
      throw forbidden(`Sending the paper from ${place.currentSiteCode} to that factory is not allowed for your account`);
    }
    return withTransaction(this.pool, async (tx) => {
      const id = await this.movementRepo.record(tx, { documentId, fromSiteId: place.currentSiteId, toSiteId, sentBy: p.id, note: cleanMovementNote(note) });
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: documentId, action: 'paper_sent', before: null, after: { fromSiteId: place.currentSiteId, toSiteId } });
      return { id };
    });
  }
 async visibleDocSite(p: Principal, documentId: string): Promise<string> {
    const sites = await this.scope(p);
    const doc = await this.pool.query('SELECT site_id FROM documents WHERE id = $1', [documentId]);
    const siteId = doc.rows[0]?.site_id as string | undefined;
    if (!siteId || (sites !== null && !sites.includes(siteId))) throw notFound('Document not found');
    return siteId;
  }
async paper(p: Principal, documentId: string): Promise<PaperState> {
    return this.paperState(await this.paperPlace(p, documentId), documentId);
  }
 async paperState(place: PaperPlace, documentId: string): Promise<PaperState> {
    const r = await this.pool.query(
      `SELECT dp.holder, dp.holder_user_id AS "holderUserId", dp.location, u.full_name AS "updatedByName", dp.updated_at AS "updatedAt"
       FROM document_paper dp LEFT JOIN users u ON u.id = dp.updated_by WHERE dp.document_id = $1`,
      [documentId],
    );
    const row = r.rows[0];
    const tracked = { currentSiteId: place.currentSiteId, currentSiteCode: place.currentSiteCode };
    return row
      ? { ...tracked, holder: row.holder, holderUserId: row.holderUserId ?? null, location: row.location, updatedByName: row.updatedByName, updatedAt: new Date(row.updatedAt).toISOString() }
      : { ...tracked, holder: null, holderUserId: null, location: null, updatedByName: null, updatedAt: null };
  }
async remind(p: Principal, documentId: string): Promise<{ sent: number }> {
    const siteId = await this.visibleDocSite(p, documentId);
    if (!can(p, 'tracking.reminders', siteId, await this.paperFacts(documentId))) throw forbidden('Sending reminders is not enabled for your account');
    const h = await this.documents.currentStepHolderIds(this.pool, documentId);
    if (!h || h.holderIds.length === 0) throw invalid('Nobody is holding this document now');
    await withTransaction(this.pool, async (tx) => {
      // Through the central repository, so mutes, factory scope, realtime and push all apply.
      await this.notifications.insertMany(tx, h.holderIds.map((id) => ({
        userId: id, documentId, event: 'step_reminder', payload: { typeCode: h.typeCode, manual: true },
      })));
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: documentId, action: 'manual_reminder', before: null, after: { holders: h.holderIds.length } });
    });
    return { sent: h.holderIds.length };
  }

  transferPaper(p: Principal, documentId: string, toUserId: string): Promise<PaperState> { return __TrackingService_transferPaper.call(this, p, documentId, toUserId); }
  workload(p: Principal, opts: { siteId?: string | null }): Promise<HolderLoad[]> { return __delegate_TrackingService_workload.call(this, p, opts); }
  trail(p: Principal, documentId: string): Promise<TrailEvent[]> { return __delegate_TrackingService_trail.call(this, p, documentId); }
  setPaper(p: Principal, documentId: string, input: { holder: string | null; location: string | null }): Promise<PaperState> { return __delegate_TrackingService_setPaper.call(this, p, documentId, input); }
  stuck(p: Principal, opts: StuckOptions): Promise<StuckRow[]> { return __delegate_TrackingService_stuck.call(this, p, opts); }
  receiveFromFactory(p: Principal, documentId: string, movementId: string): Promise<void> { return __delegate_TrackingService_receiveFromFactory.call(this, p, documentId, movementId); }
  paperFacts(documentId: string): Promise<PaperFacts | null> { return __delegate_TrackingService_paperFacts.call(this, documentId); }
}


export const __TrackingService_transferPaper: TrackingService['transferPaper'] = async function(this: TrackingService, p: Principal, documentId: string, toUserId: string) {
    // Handing a paper on is everyone's capability, so it is gated on reaching the factory
    // the paper is in — not on tracking.view, which only managers hold.
    const place = await this.movementRepo.place(this.pool, documentId);
    if (!place || !hasSiteAccess(p, place.currentSiteId)) throw notFound('Document not found');
    const siteId = place.currentSiteId;
    if (!can(p, 'tracking.transfer', siteId, await this.paperFacts(documentId))) throw forbidden('Handing over the paper original is not enabled for your account');
    if (toUserId === p.id) throw invalid('Choose another colleague', { userId: 'self' });
    const target = await this.pool.query(
      `SELECT u.full_name FROM users u
        WHERE u.id = $1 AND u.status = 'active'
          AND (EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = $2)
            OR EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                        WHERE ur.user_id = u.id AND r.all_sites))`,
      [toUserId, siteId],
    );
    if (!target.rows.length) throw invalid('Choose an active colleague in the factory the paper is in', { userId: 'factory_mismatch' });
    const to = target.rows[0].full_name as string;
    await withTransaction(this.pool, async (tx) => {
      await tx.query('INSERT INTO document_paper (document_id, updated_by) VALUES ($1, $2) ON CONFLICT (document_id) DO NOTHING', [documentId, p.id]);
      const before = await tx.query('SELECT holder, holder_user_id, location FROM document_paper WHERE document_id = $1 FOR UPDATE', [documentId]);
      const holderUserId = (before.rows[0]?.holder_user_id as string | null) ?? null;
      const decision = transferDecision({ actorId: p.id, holderUserId, managerOverride: can(p, 'tracking.paper', siteId) });
      if (!decision.allowed) throw forbidden('Only the recorded holder can hand this paper on');
      await tx.query(
        `INSERT INTO document_paper (document_id, holder, holder_user_id, location, updated_by) VALUES ($1, $2, $5, $3, $4)
         ON CONFLICT (document_id) DO UPDATE SET holder = $2, holder_user_id = $5, updated_by = $4, updated_at = now()`,
        [documentId, to, before.rows[0]?.location ?? place.currentSiteCode, p.id, toUserId],
      );
      const transfer = await tx.query(
        `INSERT INTO paper_transfers (document_id, from_user_id, to_user_id, actor_id, override, site_id)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [documentId, holderUserId, toUserId, p.id, decision.override, siteId],
      );
      const transferId = transfer.rows[0].id as string;
      await this.audit.append(tx, {
        actorId: p.id, entity: 'document', entityId: documentId, action: 'paper_transfer',
        before: { holder: before.rows[0]?.holder ?? null, holderUserId },
        after: { holder: to, holderUserId: toUserId, transferId, override: decision.override, siteId },
      });
      // Through the central repository, so mutes, factory scope, realtime and push all apply.
      await this.notifications.insertMany(tx, [{
        userId: toUserId, documentId, event: 'paper_transferred',
        payload: { transferId, fromUserId: holderUserId, actorId: p.id, override: decision.override },
      }]);
    });
    return this.paperState(place, documentId);
  };
