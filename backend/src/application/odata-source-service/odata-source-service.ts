import { __ODataSourceService_pull as __delegate_ODataSourceService_pull, __ODataSourceService_moduleRecords as __delegate_ODataSourceService_moduleRecords } from './pull-and-module-records.js';
import { __ODataSourceService_add as __delegate_ODataSourceService_add, __ODataSourceService_callSource as __delegate_ODataSourceService_callSource } from './source-creation-and-calls.js';
import { __ODataSourceService_test as __delegate_ODataSourceService_test, __ODataSourceService_moduleWrite as __delegate_ODataSourceService_moduleWrite, __ODataSourceService_list as __delegate_ODataSourceService_list } from './testing-and-module-writes.js';
import { __ODataSourceService_rawRequest as __delegate_ODataSourceService_rawRequest, __ODataSourceService_usableSources as __delegate_ODataSourceService_usableSources, __ODataSourceService_writeBack as __delegate_ODataSourceService_writeBack, __ODataSourceService_recordCall as __delegate_ODataSourceService_recordCall, __ODataSourceService_send as __delegate_ODataSourceService_send, __ODataSourceService_headersFor as __delegate_ODataSourceService_headersFor } from './raw-request-and-writeback.js';
import { __ODataSourceService_moduleList as __delegate_ODataSourceService_moduleList, type NavisionModuleList } from './module-list.js';
import { __ODataSourceService_discoverCompanies as __delegate_ODataSourceService_discoverCompanies, __ODataSourceService_signInForCompanies as __delegate_ODataSourceService_signInForCompanies, __ODataSourceService_assignCompany as __delegate_ODataSourceService_assignCompany, __ODataSourceService_allCompanies as __delegate_ODataSourceService_allCompanies, __ODataSourceService_myCompanies as __delegate_ODataSourceService_myCompanies, type NavisionCompany, type NavisionCompanyList } from './navision-companies.js';
import { __ODataSourceService_authFor as __delegate_ODataSourceService_authFor, __ODataSourceService_pullUrl as __delegate_ODataSourceService_pullUrl, __ODataSourceService_load as __delegate_ODataSourceService_load } from './auth-and-source-inputs.js';
import { Agent as HttpAgent } from 'node:http';
import { Agent as HttpsAgent } from 'node:https';
import type pg from 'pg';
import { conflict, forbidden } from '../../shared/errors.js';
import { CircuitBreakers, type CircuitBreakerOptions } from '../../shared/circuit-breaker.js';
import { type Principal } from '../../domain/authorization.js';
import { asText, isoDate, readPage } from '../../domain/odata-records.js';
import { can } from '../../domain/capabilities.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { IntegrationSecret } from '../../infrastructure/security/integration-secret.js';
import type { IntegrationService } from '../integration-service.js';
import type { SourceAnswer, NavArchivePaper, PullResult, SourceInput, SourceTestResult, WriteBackInput, WriteBackResult, SourceAuthMode } from './auth-and-source-inputs.js';
import type { DestinationGate } from '../outbound-destination-service.js';
import { isEntitySet } from '../../domain/approved-destination.js';

export class ODataSourceService {
constructor(
     readonly pool: pg.Pool,
     readonly audit: AuditRepository,
     readonly secrets: IntegrationSecret,
     readonly integrations: IntegrationService,
    /** Seams for tests: how a hostname is resolved before a call, and the call itself. */
     readonly net: {
      resolveHost?: (hostname: string) => Promise<readonly string[]>;
      fetchImpl?: typeof fetch;
      /** Breaker tuning for source outages; defaults fail fast after 5 consecutive failures for 30 s. */
      circuitBreaker?: CircuitBreakerOptions;
      /** The SSRF destination registry gate, from the composition root. */
      destinations: DestinationGate;
    },
  ) {
    this.breakers = new CircuitBreakers(net.circuitBreaker);
    this.destinations = net.destinations;
  }
 readonly destinations: DestinationGate;
 readonly breakers: CircuitBreakers;
async createRecord(integrationId: string, sourceId: string, entitySet: string, values: {[key: string]: unknown}): Promise<SourceAnswer> {
    // A push target is a path segment under the approved destination, never
    // a path of its own: ../ or a second service cannot ride along.
    if (!isEntitySet(entitySet)) throw conflict('That record set name is not one Flow will call');
    const loaded = await this.load(integrationId, sourceId);
    return this.send(loaded.source, { url: this.recordSetUrl(loaded.source, entitySet), method: 'POST', values });
  }
async updateRecord(integrationId: string, sourceId: string, entitySet: string, key: string, method: 'PATCH' | 'MERGE' | 'PUT', values: {[key: string]: unknown}): Promise<SourceAnswer> {
    if (!isEntitySet(entitySet)) throw conflict('That record set name is not one Flow will call');
    const loaded = await this.load(integrationId, sourceId);
    return this.send(loaded.source, { url: this.recordUrl(loaded.source, entitySet, key), method, values });
  }
recordSetUrl(source: {[key: string]: unknown}, entitySet: string): string {
    return `${String(source.service_url).replace(/\/+$/, '')}/${entitySet}`;
  }
recordUrl(source: {[key: string]: unknown}, entitySet: string, key: string): string {
    const numericKey = /^-?\d+(\.\d+)?$/.test(key);
    return `${this.recordSetUrl(source, entitySet)}(${numericKey ? key : `'${key.replace(/'/g, "''")}'`})`;
  }
async modules(p: Principal) {
    if (!can(p, 'integrations.ownAccount') && !can(p, 'admin.integrations') && !can(p, 'archive.view')) return [];
    const sources = await this.usableSources(p);
    return sources.map((s) => ({ ...s, writable: s.mine || can(p, 'admin.integrations') }));
  }
 assertModuleRole(p: Principal): void {
    if (!can(p, 'integrations.ownAccount') && !can(p, 'admin.integrations') && !can(p, 'archive.view')) {
      throw forbidden('Navision modules are not open to your account');
    }
  }

  browseArchive(p: Principal, integrationId: string, sourceId: string, f: { q?: string; type?: string; from?: string; to?: string; limit: number; offset: number }): Promise<{ items: NavArchivePaper[]; total: number; truncated: boolean; mine: boolean; ownerName: string | null }> { return __ODataSourceService_browseArchive.call(this, p, integrationId, sourceId, f); }
  pull(p: Principal, integrationId: string, sourceId: string): Promise<PullResult> { return __delegate_ODataSourceService_pull.call(this, p, integrationId, sourceId); }
  moduleRecords(p: Principal, integrationId: string, sourceId: string, f: { q?: string; limit: number; offset: number }): Promise<{ items: { key: string; fields: {[key: string]: string}; }[]; total: number; truncated: boolean; keyField: string; entitySet: string; writable: boolean; latencyMs: number; }> { return __delegate_ODataSourceService_moduleRecords.call(this, p, integrationId, sourceId, f); }
  add(p: Principal, integrationId: string, input: SourceInput): Promise<{ id: string; warning: string | null; destination: { id: string; status: string } }> { return __delegate_ODataSourceService_add.call(this, p, integrationId, input); }
  callSource(url: string, init: { method?: string; headers: {[key: string]: string}; body?: string }, signal: AbortSignal, source?: {[key: string]: unknown}): Promise<{ status: number; headers: {[key: string]: string}; text: string }> { return __delegate_ODataSourceService_callSource.call(this, url, init, signal, source); }
  test(p: Principal, integrationId: string, sourceId: string): Promise<SourceTestResult> { return __delegate_ODataSourceService_test.call(this, p, integrationId, sourceId); }
  moduleList(p: Principal, integrationId: string, sourceId: string): Promise<NavisionModuleList> { return __delegate_ODataSourceService_moduleList.call(this, p, integrationId, sourceId); }
  discoverCompanies(p: Principal, integrationId: string, sourceId: string): Promise<NavisionCompanyList> { return __delegate_ODataSourceService_discoverCompanies.call(this, p, integrationId, sourceId); }
  signInForCompanies(p: Principal, integrationId: string, sourceId: string): Promise<NavisionCompanyList> { return __delegate_ODataSourceService_signInForCompanies.call(this, p, integrationId, sourceId); }
  assignCompany(p: Principal, companyId: string, userId: string, assigned: boolean): Promise<{ assigned: boolean }> { return __delegate_ODataSourceService_assignCompany.call(this, p, companyId, userId, assigned); }
  allCompanies(p: Principal): Promise<{ items: NavisionCompany[] }> { return __delegate_ODataSourceService_allCompanies.call(this, p); }
  myCompanies(p: Principal): Promise<{ items: NavisionCompany[] }> { return __delegate_ODataSourceService_myCompanies.call(this, p); }
  moduleWrite(p: Principal, integrationId: string, sourceId: string, input: { action: 'create' | 'update' | 'delete'; key?: string; values?: {[key: string]: unknown} }): Promise<{ ok: boolean; status: number; body: string; latencyMs: number }> { return __delegate_ODataSourceService_moduleWrite.call(this, p, integrationId, sourceId, input); }
  list(p: Principal, integrationId: string): Promise<{ id: string; kind: string; name: string; serviceUrl: string; entitySet: string; filter: string | null; selectFields: string | null; orderBy: string | null; top: number; keyField: string; headers: {[key: string]: string}; authMode: string; authUsername: string | null; authDomain: string | null; archiveTitleField: string | null; archiveDateField: string | null; archiveTypeField: string | null; hasSecret: boolean; urlWarning: string | null; }[]> { return __delegate_ODataSourceService_list.call(this, p, integrationId); }
  rawRequest(url: string, init: { method: string; headers: {[key: string]: string}; body?: string }, signal: AbortSignal, agent: HttpAgent | HttpsAgent): Promise<{ status: number; headers: {[key: string]: string}; text: string }> { return __delegate_ODataSourceService_rawRequest.call(this, url, init, signal, agent); }
  usableSources(p: Principal): Promise<{ integrationId: string; sourceId: string; name: string; entitySet: string; authMode: string; connectionNameEn: string; connectionNameAr: string; mine: boolean; ownerName: string | null; siteId: string | null; siteNameEn: string | null; siteNameAr: string | null; }[]> { return __delegate_ODataSourceService_usableSources.call(this, p); }
  writeBack(p: Principal, integrationId: string, sourceId: string, input: WriteBackInput): Promise<WriteBackResult> { return __delegate_ODataSourceService_writeBack.call(this, p, integrationId, sourceId, input); }
  recordCall(integrationId: string, url: string, event: string, idempotencyKey: string | null, request: unknown, responseStatus: number | null, state: 'pending' | 'delivered' | 'failed' | 'dead', error: string | null, latencyMs: number | null, responseBody: string | null, attribution?: { actorId: string; ownerId: string | null; shareId: string | null }): Promise<string> { return __delegate_ODataSourceService_recordCall.call(this, integrationId, url, event, idempotencyKey, request, responseStatus, state, error, latencyMs, responseBody, attribution); }
  send(source: {[key: string]: unknown}, request: { url: string; method: string; values: {[key: string]: unknown} }): Promise<SourceAnswer> { return __delegate_ODataSourceService_send.call(this, source, request); }
  headersFor(source: {[key: string]: unknown}): {[key: string]: string} { return __delegate_ODataSourceService_headersFor.call(this, source); }
  authFor(source: {[key: string]: unknown}): { mode: SourceAuthMode; username: string; domain: string; secret: string | null } { return __delegate_ODataSourceService_authFor.call(this, source); }
  pullUrl(source: {[key: string]: unknown}, top?: number): string { return __delegate_ODataSourceService_pullUrl.call(this, source, top); }
  load(integrationId: string, sourceId: string): Promise<{ source: {[key: string]: unknown} }> { return __delegate_ODataSourceService_load.call(this, integrationId, sourceId); }
}


export const __ODataSourceService_browseArchive: ODataSourceService['browseArchive'] = async function(this: ODataSourceService, p: Principal, integrationId: string, sourceId: string, f: { q?: string; type?: string; from?: string; to?: string; limit: number; offset: number }) {
    // No archive right at all is a refusal before the connection is even
    // looked up, as before; an unshared connection stays a 404 for a reader
    // who holds the right, so its existence is not leaked either way.
    if (!can(p, 'archive.view')) throw forbidden('The archive is not open to your account');
    const usable = await this.integrations.assertUsable(p, integrationId);
    // Scoped to the link's factory: a per-factory deny of archive.view holds.
    if (!can(p, 'archive.view', usable.siteId ?? undefined)) throw forbidden('The archive is not open to your account');
    const loaded = await this.load(integrationId, sourceId);
    const source = loaded.source;
    const pageSize = 200;
    const url = this.pullUrl(source, pageSize);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    let status = 0;
    let text = '';
    try {
      const res = await this.callSource(url, { headers: this.headersFor(source) }, controller.signal, source);
      status = res.status;
      text = res.text;
    } catch (err) {
      throw conflict(`Navision could not be reached: ${(err as Error).message}`);
    } finally {
      clearTimeout(timer);
    }
    if (status < 200 || status >= 300) {
      throw conflict(
        status === 401 || status === 403
          ? 'Navision refused the sign-in on this connection'
          : `Navision answered ${status}`,
      );
    }
    let records: {[key: string]: unknown}[];
    try {
      records = readPage(JSON.parse(text) as unknown).records;
    } catch {
      throw conflict('Navision did not answer with records');
    }
    const pick = (record: {[key: string]: unknown}, configured: unknown, common: string[]): string | null => {
      const names = [typeof configured === 'string' && configured ? configured : null, ...common].filter(Boolean) as string[];
      for (const name of names) {
        const value = asText(record[name]);
        if (value) return value;
      }
      return null;
    };
    const papers: NavArchivePaper[] = records.map((record) => {
      const fields: {[key: string]: string} = {};
      for (const [name, value] of Object.entries(record)) {
        if (name === '__metadata' || name.startsWith('@odata')) continue;
        const textValue = asText(value) ?? (isoDate(value) ?? null);
        if (textValue !== null) fields[name] = textValue.slice(0, 500);
      }
      const key = asText(record[String(source.key_field ?? 'id')]) ?? '';
      const dateRaw = pick(record, source.archive_date_field, ['Posting_Date', 'Document_Date', 'Date', 'CreatedAt', 'Created_At']);
      return {
        key,
        title: pick(record, source.archive_title_field, ['Description', 'Name', 'Summary', 'Title', 'title', 'name']) ?? key,
        date: dateRaw ? isoDate(dateRaw) : null,
        type: pick(record, source.archive_type_field, ['Document_Type', 'Type', 'type']) ?? String(source.entity_set),
        fields,
      };
    });
    const q = f.q?.trim().toLowerCase();
    const filtered = papers.filter((paper) => {
      if (f.type && paper.type.toLowerCase() !== f.type.toLowerCase()) return false;
      if (f.from && (!paper.date || paper.date < f.from)) return false;
      if (f.to && (!paper.date || paper.date > f.to)) return false;
      if (q && !Object.values(paper.fields).some((v) => v.toLowerCase().includes(q)) && !paper.title.toLowerCase().includes(q)) return false;
      return true;
    });
    const owner = usable.ownerId
      ? (await this.pool.query('SELECT full_name FROM users WHERE id = $1', [usable.ownerId])).rows[0]
      : null;
    await withTransaction(this.pool, async (tx) => {
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'integration',
        entityId: integrationId,
        action: 'browse_nav_archive',
        before: null,
        after: { sourceId, ownerUserId: usable.ownerId, mine: usable.mine, shareId: usable.shareId, records: records.length, shown: filtered.length },
      });
    });
    return {
      items: filtered.slice(f.offset, f.offset + f.limit),
      total: filtered.length,
      truncated: records.length >= pageSize,
      mine: usable.mine,
      ownerName: (owner?.full_name as string | undefined) ?? null,
    };
  };
