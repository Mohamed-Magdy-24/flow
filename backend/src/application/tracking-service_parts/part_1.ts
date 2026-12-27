import type { Principal } from '../../domain/authorization.js';
import { hasSiteAccess } from '../../domain/authorization.js';
import { assertCanReceive } from '../../domain/movement.js';
import { can } from '../../domain/capabilities.js';
import { holdsPaperRight, PAPER_PERMISSION } from '../../domain/paper-permissions.js';
import { conflict, forbidden, invalid } from '../../shared/errors.js';
import { STUCK_DOCUMENTS_LIMIT } from '../../shared/constants.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { TrackingService } from './part_0.js';
import type { HolderLoad } from './part_2.js';

const __proto_TrackingService_workload: TrackingService['workload'] = async function(this: TrackingService, p: Principal, opts: { siteId?: string | null }) {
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
  };
try { TrackingService.prototype.workload = __proto_TrackingService_workload; } catch { queueMicrotask(() => { TrackingService.prototype.workload = __proto_TrackingService_workload; }); }

const __proto_TrackingService_trail: TrackingService['trail'] = async function(this: TrackingService, p: Principal, documentId: string) {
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
  };
try { TrackingService.prototype.trail = __proto_TrackingService_trail; } catch { queueMicrotask(() => { TrackingService.prototype.trail = __proto_TrackingService_trail; }); }

const __proto_TrackingService_setPaper: TrackingService['setPaper'] = async function(this: TrackingService, p: Principal, documentId: string, input: { holder: string | null; location: string | null }) {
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
  };
try { TrackingService.prototype.setPaper = __proto_TrackingService_setPaper; } catch { queueMicrotask(() => { TrackingService.prototype.setPaper = __proto_TrackingService_setPaper; }); }

const __proto_TrackingService_stuck: TrackingService['stuck'] = async function(this: TrackingService, p: Principal, opts: { minHours: number; siteId?: string | null }) {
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
  };
try { TrackingService.prototype.stuck = __proto_TrackingService_stuck; } catch { queueMicrotask(() => { TrackingService.prototype.stuck = __proto_TrackingService_stuck; }); }

const __proto_TrackingService_receiveFromFactory: TrackingService['receiveFromFactory'] = async function(this: TrackingService, p: Principal, documentId: string, movementId: string) {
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
  };
try { TrackingService.prototype.receiveFromFactory = __proto_TrackingService_receiveFromFactory; } catch { queueMicrotask(() => { TrackingService.prototype.receiveFromFactory = __proto_TrackingService_receiveFromFactory; }); }

const __proto_TrackingService_paperFacts: TrackingService['paperFacts'] = async function(this: TrackingService, documentId: string) {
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
  };
try { TrackingService.prototype.paperFacts = __proto_TrackingService_paperFacts; } catch { queueMicrotask(() => { TrackingService.prototype.paperFacts = __proto_TrackingService_paperFacts; }); }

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
