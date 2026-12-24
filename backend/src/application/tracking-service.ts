import type pg from 'pg';
import type { Principal } from '../domain/authorization.js';
import { hasSiteAccess, visibleSiteIds } from '../domain/authorization.js';
import { assertCanReceive, assertCanSend, cleanMovementNote } from '../domain/movement.js';
import { can } from '../domain/capabilities.js';
import type { PaperFacts } from '../domain/rules/condition.js';
import { holdsPaperRight, PAPER_PERMISSION, paperRouteTargets } from '../domain/paper-permissions.js';
import { transferDecision } from '../domain/factory-binding.js';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { STUCK_DOCUMENTS_LIMIT } from '../shared/constants.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { DocumentMovementRepository, MovementRow, PaperPlace } from '../infrastructure/repositories/document-movement-repository.js';
import type { DocumentReadService } from './document-read-service.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';

export interface StuckRow {
  id: string;
  number: string | null;
  typeCode: string;
  summary: string;
  siteId: string;
  siteCode: string;
  step: number;
  roleCode: string;
  hours: number;
}

export interface PaperState {
  holder: string | null;
  /** The recorded holder as an account, when the holder is a known person and not free text. */
  holderUserId: string | null;
  location: string | null;
  /** The factory the paper original is in now, from the movement log. */
  currentSiteId: string;
  currentSiteCode: string;
  updatedByName: string | null;
  updatedAt: string | null;
}

/** A factory the paper can be sent on to from where it is now, and where it is now. */
export interface MovementTargets {
  currentSiteId: string;
  currentSiteCode: string;
  items: { id: string; code: string; nameEn: string; nameAr: string }[];
}

export interface HolderLoad {
  userId: string;
  name: string;
  count: number;
  oldestHours: number;
  oldestDocumentId: string;
  oldestNumber: string | null;
}

export interface TrailEvent {
  kind: 'arrived' | 'received' | 'approved' | 'returned' | 'submit' | 'relay' | 'withdraw' | 'transfer';
  step: number | null;
  actor: string | null;
  at: string;
  /** Hours since the previous event, so each gap shows how long the paper sat. */
  gapHours: number;
  /** On a decision, which side of a branch the paper took; null when the stage has no branch. */
  side?: 'true' | 'false' | null;
}

/**
 * Paper tracking views over documents in review: which are stuck, and who holds how
 * many. Read only. Every method requires tracking.view and only sees the factories
 * the principal can see.
 */
export class TrackingService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly documents: DocumentReadService,
    private readonly users: UserRepository,
    private readonly audit: AuditRepository,
    private readonly movementRepo: DocumentMovementRepository,
    private readonly notifications: NotificationRepository,
  ) {}

  private scope(p: Principal): string[] | null {
    if (!can(p, 'tracking.view')) throw forbidden('Paper tracking is not enabled for your account');
    const vis = visibleSiteIds(p);
    // Other factories need tracking.crossSite; without it the view stays on the account's own factories.
    if (!can(p, 'tracking.crossSite')) return vis === 'all' ? [...p.siteIds] : vis.filter((id) => p.siteIds.includes(id));
    return vis === 'all' ? null : [...vis];
  }

  /** The factory a document belongs to, refusing a document outside the account's tracking scope. */
  private async documentSite(p: Principal, documentId: string): Promise<string> {
    const sites = this.scope(p);
    const doc = await this.pool.query('SELECT site_id FROM documents WHERE id = $1', [documentId]);
    const siteId = doc.rows[0]?.site_id as string | undefined;
    if (!siteId || (sites !== null && !sites.includes(siteId))) throw notFound('Document not found');
    return siteId;
  }

  /**
   * Where the paper original is now, refusing a document the account cannot track. A paper that has
   * travelled is tracked through the factory it is in, not only the one that raised it.
   */
  private async paperPlace(p: Principal, documentId: string): Promise<PaperPlace> {
    const sites = this.scope(p);
    const place = await this.movementRepo.place(this.pool, documentId);
    if (!place) throw notFound('Document not found');
    const visible = (siteId: string) => sites === null || sites.includes(siteId);
    if (!visible(place.creationSiteId) && !visible(place.currentSiteId)) throw notFound('Document not found');
    return place;
  }

  /** The paper original's movements between factories, oldest first. */
  async movements(p: Principal, documentId: string): Promise<MovementRow[]> {
    await this.paperPlace(p, documentId);
    return this.movementRepo.list(this.pool, documentId);
  }

  /**
   * The factories the paper can be sent on to from where it is now: one entry per send route the
   * account holds from that factory, so the dialog offers exactly what the API would accept.
   */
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

  /**
   * Sends the paper original to another factory, from the factory it is in now. The movement stays
   * open, so the paper counts as not delivered until someone at that factory confirms receipt.
   */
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

  /** The receiving factory confirms it has the paper: the movement closes and "where is it now" follows it. */
  async receiveFromFactory(p: Principal, documentId: string, movementId: string): Promise<void> {
    await this.paperPlace(p, documentId);
    const open = await this.movementRepo.open(this.pool, documentId);
    assertCanReceive(open, movementId);
    const toSiteId = (open as { toSiteId: string }).toSiteId;
    if (!hasSiteAccess(p, toSiteId)) throw forbidden('That paper is not at a factory you can see');
    if (!holdsPaperRight(p, PAPER_PERMISSION.receive, toSiteId)) throw forbidden('Receiving papers at that factory is not allowed for your account');
    const receiver = (await this.users.fullName(this.pool, p.id)) ?? '';
    const siteCode = (await this.pool.query('SELECT code FROM sites WHERE id = $1', [toSiteId])).rows[0].code as string;
    await withTransaction(this.pool, async (tx) => {
      const row = await this.movementRepo.receive(tx, { documentId, movementId, receivedBy: p.id });
      if (!row) throw conflict('That movement is already closed');
      await tx.query(
        `INSERT INTO document_paper (document_id, holder, holder_user_id, location, updated_by, updated_at) VALUES ($1, $2, $5, $3, $4, now())
         ON CONFLICT (document_id) DO UPDATE SET holder = $2, holder_user_id = $5, location = $3, updated_by = $4, updated_at = now()`,
        [documentId, receiver, siteCode, p.id, p.id],
      );
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: documentId, action: 'paper_received', before: { toSiteId }, after: { movementId } });
    });
  }

  /** In-review documents waiting at one step for at least `minHours`, oldest first. */
  async stuck(p: Principal, opts: { minHours: number; siteId?: string | null }): Promise<StuckRow[]> {
    const sites = this.scope(p);
    const r = await this.pool.query(
      `SELECT d.id, d.number, t.code AS "typeCode", d.summary, d.site_id AS "siteId", s.code AS "siteCode",
              d.current_step AS step, coalesce(ws.role_code, au.full_name, '') AS "roleCode",
              EXTRACT(EPOCH FROM (now() - si.assigned_at)) / 3600 AS hours
       FROM documents d
       JOIN step_instances si ON si.document_id = d.id AND si.step_no = d.current_step AND si.revision = d.revision AND si.decided_at IS NULL
       JOIN document_types t ON t.id = d.doc_type_id
       JOIN sites s ON s.id = d.site_id
       LEFT JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
       LEFT JOIN users au ON au.id = ws.assignee_user_id
       WHERE d.status = 'IN_REVIEW'
         AND ($1::uuid[] IS NULL OR d.site_id = ANY($1))
         AND ($2::uuid IS NULL OR d.site_id = $2)
         AND si.assigned_at <= now() - ($3::float8 * interval '1 hour')
       ORDER BY si.assigned_at ASC
       LIMIT ${STUCK_DOCUMENTS_LIMIT}`,
      [sites, opts.siteId ?? null, opts.minHours],
    );
    return r.rows.map((x) => ({ ...x, hours: Math.floor(Number(x.hours)) })) as StuckRow[];
  }

  /** For each person who can act now, how many documents wait on them and the oldest. */
  async workload(p: Principal, opts: { siteId?: string | null }): Promise<HolderLoad[]> {
    const sites = this.scope(p);
    const open = await this.pool.query<{ id: string; number: string | null; hours: string }>(
      `SELECT d.id, d.number, EXTRACT(EPOCH FROM (now() - si.assigned_at)) / 3600 AS hours
       FROM documents d
       JOIN step_instances si ON si.document_id = d.id AND si.step_no = d.current_step AND si.revision = d.revision AND si.decided_at IS NULL
       WHERE d.status = 'IN_REVIEW' AND ($1::uuid[] IS NULL OR d.site_id = ANY($1)) AND ($2::uuid IS NULL OR d.site_id = $2)
       LIMIT 1000`,
      [sites, opts.siteId ?? null],
    );
    const byUser = new Map<string, HolderLoad>();
    for (const row of open.rows) {
      const info = await this.documents.currentStepHolderIds(this.pool, row.id);
      if (!info) continue;
      const hours = Math.floor(Number(row.hours));
      for (const userId of info.holderIds) {
        const cur = byUser.get(userId);
        if (!cur) byUser.set(userId, { userId, name: '', count: 1, oldestHours: hours, oldestDocumentId: row.id, oldestNumber: row.number });
        else {
          cur.count += 1;
          if (hours > cur.oldestHours) Object.assign(cur, { oldestHours: hours, oldestDocumentId: row.id, oldestNumber: row.number });
        }
      }
    }
    for (const l of byUser.values()) l.name = (await this.users.fullName(this.pool, l.userId)) ?? '';
    return [...byUser.values()].filter((l) => l.name).sort((a, b) => b.count - a.count || b.oldestHours - a.oldestHours);
  }

  /** The custody trail of one document: every arrival, receipt and hand-over with who and when. */
  async trail(p: Principal, documentId: string): Promise<TrailEvent[]> {
    await this.paperPlace(p, documentId);
    const r = await this.pool.query(
      `SELECT kind, step_no AS step, actor, at, side FROM (
         SELECT 'arrived' AS kind, si.step_no, NULL::text AS actor, si.assigned_at AS at, NULL::text AS side FROM step_instances si WHERE si.document_id = $1
         UNION ALL
         SELECT 'received', si.step_no, u.full_name, si.received_at, NULL::text AS side FROM step_instances si LEFT JOIN users u ON u.id = si.assignee_id WHERE si.document_id = $1 AND si.received_at IS NOT NULL
         UNION ALL
         SELECT h.kind, h.step_no, u.full_name, h.handed_over_at, NULL::text AS side FROM handover_log h JOIN users u ON u.id = h.handed_over_by WHERE h.document_id = $1 AND h.kind IN ('submit', 'relay', 'withdraw')
         UNION ALL
         SELECT si.decision, si.step_no, u.full_name, si.decided_at, si.branch_side AS side FROM step_instances si LEFT JOIN users u ON u.id = si.assignee_id WHERE si.document_id = $1 AND si.decided_at IS NOT NULL
         UNION ALL
         SELECT 'transfer', NULL, COALESCE(fu.full_name, '—') || ' → ' || tu.full_name, pt.created_at, NULL::text FROM paper_transfers pt
           LEFT JOIN users fu ON fu.id = pt.from_user_id JOIN users tu ON tu.id = pt.to_user_id WHERE pt.document_id = $1
       ) e ORDER BY at, step_no NULLS LAST`,
      [documentId],
    );
    let prev: number | null = null;
    return r.rows.map((x) => {
      const t = new Date(x.at).getTime();
      const gap = prev === null ? 0 : Math.max(0, Math.floor((t - prev) / 3_600_000));
      prev = t;
      return { kind: x.kind, step: x.step, actor: x.actor, at: new Date(x.at).toISOString(), gapHours: gap, side: (x.side as 'true' | 'false' | null) ?? null };
    });
  }

  private async visibleDocSite(p: Principal, documentId: string): Promise<string> {
    const sites = this.scope(p);
    const doc = await this.pool.query('SELECT site_id FROM documents WHERE id = $1', [documentId]);
    const siteId = doc.rows[0]?.site_id as string | undefined;
    if (!siteId || (sites !== null && !sites.includes(siteId))) throw notFound('Document not found');
    return siteId;
  }

  /** Where the paper original is now (empty fields when nobody recorded it). */
  async paper(p: Principal, documentId: string): Promise<PaperState> {
    return this.paperState(await this.paperPlace(p, documentId), documentId);
  }

  private async paperState(place: PaperPlace, documentId: string): Promise<PaperState> {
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

  /** The paper's own values, so a rule about its type, its amount or its stage can decide. */
  private async paperFacts(documentId: string): Promise<PaperFacts | null> {
    const r = await this.pool.query(
      'SELECT id, site_id, department_id, doc_type_id, status, creator_id, amount, current_step FROM documents WHERE id = $1',
      [documentId],
    );
    const d = r.rows[0];
    if (!d) return null;
    return {
      id: d.id as string,
      siteId: d.site_id as string,
      departmentId: d.department_id as string | null,
      documentTypeId: d.doc_type_id as string,
      status: d.status as string,
      creatorId: d.creator_id as string,
      amount: d.amount === null || d.amount === undefined ? null : Number(d.amount),
      stepNo: d.current_step as number | null,
    };
  }

  /**
   * Hand the paper original to a named colleague in the factory the paper is in now.
   * Only the recorded holder hands it on; a manager (tracking.paper) may move another
   * person's paper and that is recorded as an override. The receiver must be an active
   * account assigned to that factory — a paper crosses factories by send/receive, never
   * by naming somebody elsewhere. Every hand-over is a paper_transfers row, on the trail.
   */
  async transferPaper(p: Principal, documentId: string, toUserId: string): Promise<PaperState> {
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
  }

  /** Nudge the people who hold the current step. Needs tracking.reminders. */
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

  /** Record who holds the paper original and where it is. Needs tracking.paper and sight of the factory. */
  async setPaper(p: Principal, documentId: string, input: { holder: string | null; location: string | null }): Promise<PaperState> {
    // The factory the paper is in now decides, not the one that raised it:
    // a manager of the creation factory does not rewrite custody elsewhere.
    const place = await this.paperPlace(p, documentId);
    const siteId = place.currentSiteId;
    if (!can(p, 'tracking.paper', siteId, await this.paperFacts(documentId))) throw forbidden('Recording the paper original is not enabled for your account');
    const holder = input.holder?.trim() || null;
    const location = input.location?.trim() || null;
    if (!holder && !location) throw invalid('Say who holds the paper or where it is kept');
    await withTransaction(this.pool, async (tx) => {
      const before = await tx.query('SELECT holder, holder_user_id, location FROM document_paper WHERE document_id = $1', [documentId]);
      // A location-only correction (or restating the same holder) keeps the
      // recorded holder account; only naming a different holder clears it.
      const keepHolderId = holder !== null && holder === (before.rows[0]?.holder ?? null)
        ? ((before.rows[0]?.holder_user_id as string | null) ?? null) : null;
      await tx.query(
        `INSERT INTO document_paper (document_id, holder, holder_user_id, location, updated_by) VALUES ($1, $2, $5, $3, $4)
         ON CONFLICT (document_id) DO UPDATE SET holder = $2, holder_user_id = $5, location = $3, updated_by = $4, updated_at = now()`,
        [documentId, holder, location, p.id, keepHolderId],
      );
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: documentId, action: 'paper', before: before.rows[0] ?? null, after: { holder, location } });
    });
    return this.paper(p, documentId);
  }
}
