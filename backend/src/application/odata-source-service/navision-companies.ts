import { can } from '../../domain/capabilities.js';
import { forbidden, notFound } from '../../shared/errors.js';
import { asText, readPage } from '../../domain/odata-records.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { Principal } from '../../domain/authorization.js';
import { ODataSourceService } from './odata-source-service.js';

export interface NavisionCompany {
  readonly id: string;
  readonly name: string;
  readonly integrationId: string;
}

export interface NavisionCompanyList {
  /** True only when the server itself answered; never inferred from an empty list. */
  readonly ok: boolean;
  readonly items: readonly NavisionCompany[];
  readonly message: string | null;
}

/**
 * The companies this Navision server exposes, asked of the server with the credentials on the
 * connection that is passed in. Nothing is cached and nothing is guessed: a server that refuses or
 * cannot be reached answers with a sentence, never with an empty list that would read as "none".
 */
async function companiesOnServer(
  service: ODataSourceService,
  source: {[key: string]: unknown},
): Promise<{ ok: boolean; names: string[]; message: string | null }> {
  const base = String(source.service_url).replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const res = await service.callSource(`${base}/Company`, { headers: service.headersFor(source) }, controller.signal, source);
    if (res.status === 401 || res.status === 403) {
      return { ok: false, names: [], message: 'Navision refused the sign-in, so its companies cannot be read. Check the username and the password on this connection.' };
    }
    if (res.status < 200 || res.status >= 300) {
      return { ok: false, names: [], message: `Navision answered HTTP ${res.status}, so its companies cannot be read.` };
    }
    let records: {[key: string]: unknown}[];
    try {
      records = readPage(JSON.parse(res.text) as unknown).records;
    } catch {
      return { ok: false, names: [], message: 'Navision answered, but not with a company list, so its companies cannot be read.' };
    }
    const names = [...new Set(records.map((r) => asText(r.Name) ?? asText(r.No) ?? '').filter((n) => n.length > 0))].sort();
    if (names.length === 0) {
      return { ok: false, names: [], message: 'Navision answered, but not with a company list, so its companies cannot be read. Check that the address points at the OData service.' };
    }
    return { ok: true, names, message: null };
  } catch {
    return { ok: false, names: [], message: 'Navision could not be reached, so its companies cannot be read yet. Check the address and that the server is running.' };
  } finally {
    clearTimeout(timer);
  }
}

async function rememberCompanies(service: ODataSourceService, integrationId: string, names: readonly string[]): Promise<NavisionCompany[]> {
  const items: NavisionCompany[] = [];
  for (const name of names) {
    const r = await service.pool.query(
      `INSERT INTO navision_companies (integration_id, name) VALUES ($1, $2)
         ON CONFLICT (integration_id, name) DO UPDATE SET discovered_at = now()
       RETURNING id, name`,
      [integrationId, name],
    );
    items.push({ id: r.rows[0].id as string, name: r.rows[0].name as string, integrationId });
  }
  return items;
}

/** The administrator discovers every company the server exposes, on the company connection. */
export const __ODataSourceService_discoverCompanies: ODataSourceService['discoverCompanies'] = async function(this: ODataSourceService, p: Principal, integrationId: string, sourceId: string): Promise<NavisionCompanyList> {
  if (!can(p, 'admin.integrations')) throw forbidden('Only an integration administrator discovers the companies on the Navision server');
  const loaded = await this.load(integrationId, sourceId);
  const answer = await companiesOnServer(this, loaded.source);
  if (!answer.ok) return { ok: false, items: [], message: answer.message };
  const items = await rememberCompanies(this, integrationId, answer.names);
  await withTransaction(this.pool, async (tx) => {
    await this.audit.append(tx, { actorId: p.id, entity: 'integration', entityId: integrationId, action: 'discover_nav_companies', before: null, after: { sourceId, companies: items.map((c) => c.name) } });
  });
  return { ok: true, items, message: null };
};

/**
 * The person signs in with their own Navision account on their own link, and the server answers what
 * that account may open. That answer replaces what Flow believed before: reach is never inherited.
 */
export const __ODataSourceService_signInForCompanies: ODataSourceService['signInForCompanies'] = async function(this: ODataSourceService, p: Principal, integrationId: string, sourceId: string): Promise<NavisionCompanyList> {
  await this.integrations.assertOwnerOf(p, integrationId);
  const loaded = await this.load(integrationId, sourceId);
  const answer = await companiesOnServer(this, loaded.source);
  if (!answer.ok) return { ok: false, items: [], message: answer.message };
  const items = await rememberCompanies(this, integrationId, answer.names);
  await withTransaction(this.pool, async (tx) => {
    await tx.query(
      'DELETE FROM navision_company_reach WHERE user_id = $1 AND company_id IN (SELECT id FROM navision_companies WHERE integration_id = $2)',
      [p.id, integrationId],
    );
    for (const item of items) {
      await tx.query('INSERT INTO navision_company_reach (user_id, company_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [p.id, item.id]);
    }
  });
  return { ok: true, items, message: null };
};

/** The administrator narrows: which of the discovered companies this person may see. */
export const __ODataSourceService_assignCompany: ODataSourceService['assignCompany'] = async function(this: ODataSourceService, p: Principal, companyId: string, userId: string, assigned: boolean): Promise<{ assigned: boolean }> {
  if (!can(p, 'admin.integrations')) throw forbidden('Only an integration administrator decides which Navision companies a person sees');
  const company = await this.pool.query('SELECT id FROM navision_companies WHERE id = $1', [companyId]);
  if (company.rowCount === 0) throw notFound('Navision company not found');
  if (assigned) {
    await this.pool.query(
      `INSERT INTO navision_company_assignments (user_id, company_id, assigned_by) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, company_id) DO UPDATE SET assigned_by = EXCLUDED.assigned_by, assigned_at = now()`,
      [userId, companyId, p.id],
    );
  } else {
    await this.pool.query('DELETE FROM navision_company_assignments WHERE user_id = $1 AND company_id = $2', [userId, companyId]);
  }
  return { assigned };
};

/** Every company an administrator has discovered, for the screen that assigns them. */
export const __ODataSourceService_allCompanies: ODataSourceService['allCompanies'] = async function(this: ODataSourceService, p: Principal): Promise<{ items: NavisionCompany[] }> {
  if (!can(p, 'admin.integrations')) throw forbidden('Only an integration administrator sees every Navision company');
  const r = await this.pool.query('SELECT id, name, integration_id AS "integrationId" FROM navision_companies ORDER BY name');
  return { items: r.rows as NavisionCompany[] };
};

/**
 * What one person sees: the companies their own Navision account reached, narrowed by the
 * administrator's assignment. An assignment alone shows nothing, and reach alone shows nothing:
 * nobody sees every company by default.
 */
export const __ODataSourceService_myCompanies: ODataSourceService['myCompanies'] = async function(this: ODataSourceService, p: Principal): Promise<{ items: NavisionCompany[] }> {
  const r = await this.pool.query(
    `SELECT c.id, c.name, c.integration_id AS "integrationId"
       FROM navision_companies c
       JOIN navision_company_reach r ON r.company_id = c.id AND r.user_id = $1
       JOIN navision_company_assignments a ON a.company_id = c.id AND a.user_id = $1
      ORDER BY c.name`,
    [p.id],
  );
  return { items: r.rows as NavisionCompany[] };
};
