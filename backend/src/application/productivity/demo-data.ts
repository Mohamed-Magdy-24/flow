import type pg from 'pg';
import { can } from '../../domain/capabilities.js';
import type { Principal } from '../../domain/authorization.js';
import { forbidden, invalid } from '../../shared/errors.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import { DemoTenant, type DemoTenantState } from './demo-tenant.js';

export type { DemoTenantState };

/**
 * In-app demo data (#51) for a live installation: clearly marked demo
 * drafts the admin creates and removes in one action, instead of the
 * env-gated seed that only a developer can run. Demo papers are the
 * admin's own drafts (documents.is_demo), never submitted, never anyone
 * else's; removing deletes exactly those drafts and nothing else.
 * A type whose form needs required fields is skipped and reported,
 * never filled with invented values.
 * While the demo tenant (demo-tenant.ts) is on, drafts land there.
 */
export interface DemoDataDeps {
  createDraft: (p: Principal, input: {
    typeCode: string; siteId: string; summary: string;
    amount: string | null; currency: string | null;
    payload: { [key: string]: unknown }; isDemo: boolean;
  }) => Promise<{ id: string }>;
  deleteDraft: (p: Principal, id: string, version: number) => Promise<void>;
  audit: AuditRepository;
}

const MAX_DEMO_TYPES = 10;

export class DemoDataService {
  private readonly tenant: DemoTenant;

  constructor(
    private readonly pool: pg.Pool,
    private readonly deps: DemoDataDeps,
  ) {
    this.tenant = new DemoTenant(pool, deps.audit, deps.deleteDraft);
  }

  async tenantOn(p: Principal): Promise<{ demoTenant: DemoTenantState }> {
    this.requireAdmin(p);
    return this.tenant.on(p);
  }

  async tenantOff(p: Principal): Promise<{ demoTenant: DemoTenantState | null; removed: number }> {
    this.requireAdmin(p);
    return this.tenant.off(p);
  }

  private requireAdmin(p: Principal): void {
    if (!can(p, 'admin.configTransfer')) {
      throw forbidden('Only a top approver can manage demo data');
    }
  }

  async status(p: Principal): Promise<{ demoDrafts: number; demoTenant: DemoTenantState | null }> {
    this.requireAdmin(p);
    const [drafts, site] = await Promise.all([
      this.pool.query<{ count: number }>(
        `SELECT count(*)::int AS count FROM documents
          WHERE creator_id = $1 AND status = 'DRAFT' AND is_demo`,
        [p.id],
      ),
      this.tenant.site(this.pool),
    ]);
    return { demoDrafts: drafts.rows[0]?.count ?? 0, demoTenant: this.tenant.state(site) };
  }

  async create(p: Principal): Promise<{ created: string[]; skipped: { typeCode: string; reason: string }[] }> {
    this.requireAdmin(p);
    const tenant = await this.tenant.site(this.pool);
    let siteId: string | undefined;
    if (tenant?.isDemo && tenant.active) {
      // Demo drafts belong in the demo location while it is on; a caller
      // who has not joined it yet turns it on first (that assigns them),
      // rather than demo papers leaking back into a real location.
      if (!p.siteIds.includes(tenant.id)) {
        throw invalid('Turn the demo location on first so you are assigned to it', { demoTenant: 'not_assigned' });
      }
      siteId = tenant.id;
    } else {
      siteId = p.siteIds[0];
    }
    if (!siteId) throw invalid('Your account has no location for demo papers', { siteId: 'required' });
    const types = await this.pool.query<{ code: string; name_en: string }>(
      'SELECT code, name_en FROM document_types WHERE enabled ORDER BY code LIMIT $1',
      [MAX_DEMO_TYPES],
    );
    const existing = await this.pool.query<{ code: string }>(
      `SELECT t.code FROM documents d JOIN document_types t ON t.id = d.doc_type_id
        WHERE d.creator_id = $1 AND d.status = 'DRAFT' AND d.is_demo`,
      [p.id],
    );
    const have = new Set(existing.rows.map((r) => r.code));
    const created: string[] = [];
    const skipped: { typeCode: string; reason: string }[] = [];
    for (const type of types.rows) {
      if (have.has(type.code)) {
        skipped.push({ typeCode: type.code, reason: 'already_exists' });
        continue;
      }
      try {
        await this.deps.createDraft(p, {
          typeCode: type.code,
          siteId,
          summary: `[Demo] ${type.name_en} example`,
          amount: null,
          currency: null,
          payload: {}, isDemo: true,
        });
        created.push(type.code);
      } catch {
        skipped.push({ typeCode: type.code, reason: 'refused' });
      }
    }
    return { created, skipped };
  }

  async remove(p: Principal): Promise<{ removed: number }> {
    this.requireAdmin(p);
    const rows = await this.pool.query<{ id: string; version: number }>(
      `SELECT id, version FROM documents
        WHERE creator_id = $1 AND status = 'DRAFT' AND is_demo`,
      [p.id],
    );
    let removed = 0;
    for (const row of rows.rows) {
      await this.deps.deleteDraft(p, row.id, row.version);
      removed += 1;
    }
    return { removed };
  }
}
