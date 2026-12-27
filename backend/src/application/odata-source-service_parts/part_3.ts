import { forbidden, invalid } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { readPage } from '../../domain/odata-records.js';
import { judgeOutboundUrl } from '../../domain/outbound-url.js';
import { can } from '../../domain/capabilities.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { ODataSourceService } from './part_0.js';
import type { SourceTestResult } from './part_5.js';

const __proto_ODataSourceService_test: ODataSourceService['test'] = async function(this: ODataSourceService, p: Principal, integrationId: string, sourceId: string) {
    await this.integrations.assertOwnerOf(p, integrationId);
    const loaded = await this.load(integrationId, sourceId);
    const url = this.pullUrl(loaded.source, 1);
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    let result: SourceTestResult;
    try {
      const res = await this.callSource(url, { headers: this.headersFor(loaded.source) }, controller.signal, loaded.source);
      const latencyMs = Date.now() - started;
      if (res.status === 401 || res.status === 403) {
        result = { ok: false, diagnosis: 'auth', status: res.status, latencyMs, message: 'The system refused the sign-in. Check the sign-in kind, the username and the password or access key.' };
      } else if (res.status === 404) {
        result = { ok: false, diagnosis: 'not_found', status: res.status, latencyMs, message: 'The system answered, but this record set is not there. Check the address, the company and that the service is published.' };
      } else if (res.status < 200 || res.status >= 300) {
        result = { ok: false, diagnosis: 'http', status: res.status, latencyMs, message: `The system answered HTTP ${res.status}.` };
      } else {
        let records: number | null = null;
        try {
          records = readPage(JSON.parse(res.text) as unknown).records.length;
        } catch {
          records = null;
        }
        result = records === null
          ? { ok: false, diagnosis: 'not_odata', status: res.status, latencyMs, message: 'The system answered, but not with OData records. Check the address points at the OData service.' }
          : { ok: true, diagnosis: 'ok', status: res.status, latencyMs, message: 'Signed in and read the record set.' };
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const tls = /certificate|self.signed|unable to verify|ERR_TLS|SSL/i.test(message);
      result = {
        ok: false,
        diagnosis: tls ? 'tls' : 'unreachable',
        status: 0,
        latencyMs: Date.now() - started,
        message: tls
          ? 'The certificate could not be verified. Fix the certificate on the NAV server; Flow does not skip verification.'
          : `The system could not be reached: ${message}`,
      };
    } finally {
      clearTimeout(timer);
    }
    await withTransaction(this.pool, async (tx) => {
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'integration',
        entityId: integrationId,
        action: 'test_source',
        before: null,
        after: { sourceId, diagnosis: result.diagnosis, status: result.status },
      });
    });
    return result;
  };
try { ODataSourceService.prototype.test = __proto_ODataSourceService_test; } catch { queueMicrotask(() => { ODataSourceService.prototype.test = __proto_ODataSourceService_test; }); }

const __proto_ODataSourceService_moduleWrite: ODataSourceService['moduleWrite'] = async function(this: ODataSourceService, p: Principal, integrationId: string, sourceId: string, input: { action: 'create' | 'update' | 'delete'; key?: string; values?: Record<string, unknown> }) {
    this.assertModuleRole(p);
    const usable = await this.integrations.assertUsable(p, integrationId);
    if (!usable.mine && !can(p, 'admin.integrations')) {
      throw forbidden('This Navision link belongs to someone else; link your own Navision user to change records');
    }
    const loaded = await this.load(integrationId, sourceId);
    const source = loaded.source;
    const entitySet = String(source.entity_set);
    const values = input.values ?? {};
    if (input.action !== 'delete' && Object.keys(values).length === 0) throw invalid('Send at least one field', { values: 'required' });
    if (input.action !== 'create' && !input.key) throw invalid('Name the record by its key', { key: 'required' });
    const started = Date.now();
    const answer =
      input.action === 'create'
        ? await this.send(source, { url: this.recordSetUrl(source, entitySet), method: 'POST', values })
        : input.action === 'update'
          ? await this.send(source, { url: this.recordUrl(source, entitySet, input.key!), method: 'PATCH', values })
          : await this.send(source, { url: this.recordUrl(source, entitySet, input.key!), method: 'DELETE', values: {} });
    const latencyMs = Date.now() - started;
    await this.recordCall(
      integrationId,
      answer.url,
      `odata.module.${input.action}`,
      null,
      { sourceId, entitySet, key: input.key ?? null, values },
      answer.status || null,
      answer.ok ? 'delivered' : 'dead',
      answer.failure,
      latencyMs,
      answer.body.slice(0, 2000),
      { actorId: p.id, ownerId: usable.ownerId, shareId: usable.shareId },
    );
    await withTransaction(this.pool, async (tx) => {
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'integration',
        entityId: integrationId,
        action: `nav_module_${input.action}`,
        before: null,
        after: { sourceId, entitySet, key: input.key ?? null, fields: Object.keys(values), status: answer.status, ok: answer.ok },
      });
    });
    return { ok: answer.ok, status: answer.status, body: answer.body, latencyMs };
  };
try { ODataSourceService.prototype.moduleWrite = __proto_ODataSourceService_moduleWrite; } catch { queueMicrotask(() => { ODataSourceService.prototype.moduleWrite = __proto_ODataSourceService_moduleWrite; }); }

const __proto_ODataSourceService_list: ODataSourceService['list'] = async function(this: ODataSourceService, p: Principal, integrationId: string) {
    // The source list carries the service address, headers and sign-in name:
    // the owner's alone, as before. A share grants browsing the archive
    // through a company connection, not its configuration. The usable
    // check first keeps a connection the caller cannot reach a 404.
    await this.integrations.assertUsable(p, integrationId);
    await this.integrations.assertOwnerOf(p, integrationId);
    const r = await this.pool.query(
      `SELECT id, kind, name, service_url, entity_set, filter, select_fields, order_by, top_limit, key_field, headers, auth_mode, auth_username, auth_domain, archive_title_field, archive_date_field, archive_type_field, (secret_cipher IS NOT NULL) AS has_secret
       FROM integration_sources WHERE integration_id = $1 ORDER BY created_at`,
      [integrationId],
    );
    return r.rows.map((x) => ({
      id: x.id as string,
      kind: x.kind as string,
      name: x.name as string,
      serviceUrl: x.service_url as string,
      entitySet: x.entity_set as string,
      filter: (x.filter as string | null) ?? null,
      selectFields: (x.select_fields as string | null) ?? null,
      orderBy: (x.order_by as string | null) ?? null,
      top: x.top_limit as number,
      keyField: x.key_field as string,
      headers: (x.headers as Record<string, string>) ?? {},
      authMode: (x.auth_mode as string) ?? 'bearer',
      authUsername: (x.auth_username as string | null) ?? null,
      authDomain: (x.auth_domain as string | null) ?? null,
      archiveTitleField: (x.archive_title_field as string | null) ?? null,
      archiveDateField: (x.archive_date_field as string | null) ?? null,
      archiveTypeField: (x.archive_type_field as string | null) ?? null,
      hasSecret: x.has_secret as boolean,
      // Said on every read, not only at save time: a source saved before this policy existed, or by
      // someone else, still shows the administrator what the server will call.
      urlWarning: (() => {
        const verdict = judgeOutboundUrl(x.service_url as string);
        return verdict.ok ? verdict.warning : `This address is refused by the outbound-address policy: ${verdict.reason}`;
      })(),
    }));
  };
try { ODataSourceService.prototype.list = __proto_ODataSourceService_list; } catch { queueMicrotask(() => { ODataSourceService.prototype.list = __proto_ODataSourceService_list; }); }
