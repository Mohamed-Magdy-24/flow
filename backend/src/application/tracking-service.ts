import type pg from 'pg';
import type { Principal } from '../domain/authorization.js';
import { visibleSiteIds } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { forbidden } from '../shared/errors.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { DocumentService } from './document-service.js';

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

export interface HolderLoad {
  userId: string;
  name: string;
  count: number;
  oldestHours: number;
  oldestDocumentId: string;
  oldestNumber: string | null;
}

/**
 * Paper tracking views over documents in review: which are stuck, and who holds how
 * many. Read only. Every method requires tracking.view and only sees the factories
 * the principal can see.
 */
export class TrackingService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly documents: DocumentService,
    private readonly users: UserRepository,
  ) {}

  private scope(p: Principal): string[] | null {
    if (!can(p, 'tracking.view')) throw forbidden('Paper tracking is not enabled for your account');
    const vis = visibleSiteIds(p);
    return vis === 'all' ? null : [...vis];
  }

  /** In-review documents waiting at one step for at least `minHours`, oldest first. */
  async stuck(p: Principal, opts: { minHours: number; siteId?: string | null }): Promise<StuckRow[]> {
    const sites = this.scope(p);
    const r = await this.pool.query(
      `SELECT d.id, d.number, t.code AS "typeCode", d.summary, d.site_id AS "siteId", s.code AS "siteCode",
              d.current_step AS step, ws.role_code AS "roleCode",
              EXTRACT(EPOCH FROM (now() - si.assigned_at)) / 3600 AS hours
       FROM documents d
       JOIN step_instances si ON si.document_id = d.id AND si.step_no = d.current_step AND si.revision = d.revision AND si.decided_at IS NULL
       JOIN document_types t ON t.id = d.doc_type_id
       JOIN sites s ON s.id = d.site_id
       LEFT JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
       WHERE d.status = 'IN_REVIEW'
         AND ($1::uuid[] IS NULL OR d.site_id = ANY($1))
         AND ($2::uuid IS NULL OR d.site_id = $2)
         AND si.assigned_at <= now() - ($3::float8 * interval '1 hour')
       ORDER BY si.assigned_at ASC
       LIMIT 200`,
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
}
