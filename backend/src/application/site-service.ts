import type pg from 'pg';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { ROLE } from '../domain/roles.js';
import { hasRole, type Principal } from '../domain/authorization.js';
import type { SiteRepository, SiteRow } from '../infrastructure/repositories/site-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import { ALL_SITE_ROLES } from '../domain/roles.js';

export class SiteService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly sites: SiteRepository,
    private readonly audit: AuditRepository,
  ) {}

  list(p: Principal): Promise<SiteRow[]> {
    if (hasRole(p, ROLE.CFO)) return this.sites.listAll(this.pool);
    return this.sites.listForUser(this.pool, p.id, p.roles.some((r) => ALL_SITE_ROLES.includes(r)));
  }

  listUsers(p: Principal) {
    this.requireCfo(p);
    return this.sites.listUsersWithSites(this.pool);
  }

  async create(p: Principal, input: { code: string; nameEn: string; nameAr: string; address?: string | undefined }): Promise<SiteRow> {
    this.requireCfo(p);
    return withTransaction(this.pool, async (tx) => {
      const site = await this.sites.create(tx, input);
      await this.audit.append(tx, { actorId: p.id, entity: 'site', entityId: site.id, action: 'create', before: null, after: site });
      return site;
    });
  }

  async update(
    p: Principal,
    id: string,
    input: { nameEn?: string | undefined; nameAr?: string | undefined; address?: string | undefined; active?: boolean | undefined },
  ): Promise<SiteRow> {
    this.requireCfo(p);
    return withTransaction(this.pool, async (tx) => {
      const site = await this.sites.update(tx, id, input);
      if (!site) throw notFound('Site not found');
      await this.audit.append(tx, { actorId: p.id, entity: 'site', entityId: id, action: 'update', before: null, after: input });
      return site;
    });
  }

  async assignUserSites(p: Principal, userId: string, siteIds: string[]): Promise<void> {
    this.requireCfo(p);
    const unique = [...new Set(siteIds)];
    await withTransaction(this.pool, async (tx) => {
      if (unique.length > 0 && (await this.sites.countExisting(tx, unique)) !== unique.length) {
        throw invalid('Unknown or inactive site', { siteIds: 'unknown' });
      }
      await this.sites.replaceUserSites(tx, userId, unique, p.id);
      await this.audit.append(tx, { actorId: p.id, entity: 'user_sites', entityId: userId, action: 'replace', before: null, after: unique });
    });
  }

  private requireCfo(p: Principal): void {
    if (!hasRole(p, ROLE.CFO)) throw forbidden('Only the CFO can manage factories');
  }
}
