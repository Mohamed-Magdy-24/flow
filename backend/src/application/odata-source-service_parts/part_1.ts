import { conflict, forbidden, invalid } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { asText, isoDate, readPage } from '../../domain/odata-records.js';
import { can } from '../../domain/capabilities.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { ODataSourceService } from './part_0.js';

const __proto_ODataSourceService_pull: ODataSourceService['pull'] = async function(this: ODataSourceService, p: Principal, integrationId: string, sourceId: string) {
    // A pull is a write: it raises papers under the connection owner's
    // credentials and mapping, so it stays the owner's alone, as before.
    // A share grants browsing the archive, never pulling.
    await this.integrations.assertUsable(p, integrationId);
    const usable = await this.integrations.assertOwnerOf(p, integrationId);
    const loaded = await this.load(integrationId, sourceId);
    const mapping = await this.pool.query(
      `SELECT * FROM integration_mappings WHERE integration_id = $1 AND target_kind = 'create_document' ORDER BY created_at LIMIT 1`,
      [integrationId],
    );
    if (mapping.rowCount === 0) throw invalid('This integration has no mapping that creates a paper, so a record has nowhere to go', { mapping: 'missing' });
    const map = mapping.rows[0];
    if (usable.siteId && map.site_id !== usable.siteId) {
      throw invalid('This connection is bound to one factory; its mapping raises papers in another', { siteId: 'factory_mismatch' });
    }
    const url = this.pullUrl(loaded.source);
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    let status = 0;
    let text = '';
    try {
      const res = await this.callSource(url, { headers: this.headersFor(loaded.source) }, controller.signal, loaded.source);
      status = res.status;
      text = res.text;
    } catch (err) {
      await this.recordCall(integrationId, url, 'odata.pull', null, { url }, null, 'dead', `The source could not be reached: ${(err as Error).message}`, Date.now() - started, null, { actorId: p.id, ownerId: p.id, shareId: null });
      throw conflict(`The OData source could not be reached: ${(err as Error).message}`);
    } finally {
      clearTimeout(timer);
    }
    if (status < 200 || status >= 300) {
      await this.recordCall(integrationId, url, 'odata.pull', null, { url }, status, 'dead', `HTTP ${status}: ${text.slice(0, 300)}`, Date.now() - started, text.slice(0, 2000), { actorId: p.id, ownerId: p.id, shareId: null });
      throw conflict(`The OData source answered ${status}: ${text.slice(0, 200)}`);
    }
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      await this.recordCall(integrationId, url, 'odata.pull', null, { url }, status, 'dead', 'The answer was not JSON', Date.now() - started, text.slice(0, 2000), { actorId: p.id, ownerId: p.id, shareId: null });
      throw conflict('The OData source did not answer with JSON');
    }
    // A v4 service answers under `value`, a v3 service (NAV 2015) under `results`; both are the same read.
    const records = readPage(body).records;
    const created: string[] = [];
    let skipped = 0;
    for (const record of records) {
      const key = `${String(loaded.source.entity_set)}:${String(record[String(loaded.source.key_field)] ?? '')}`;
      const seen = await this.pool.query(
        `SELECT id FROM integration_calls WHERE integration_id = $1 AND idempotency_key = $2 AND state = 'delivered'`,
        [integrationId, key],
      );
      if (seen.rowCount !== 0) {
        skipped += 1;
        continue;
      }
      const payload: Record<string, unknown> = { ...record, payload: record };
      for (const field of (map.required_fields as string[]) ?? []) {
        if (payload[field] === undefined) throw invalid(`The record is missing ${field}`, { payload: `missing_${field}` });
      }
      const callId = await this.recordCall(integrationId, url, 'odata.pull', key, { url, record }, null, 'pending', null, null, null, { actorId: p.id, ownerId: p.id, shareId: null });
      const recordStarted = Date.now();
      try {
        const documentId = await this.integrations.applyInbound(map, payload, integrationId);
        await this.pool.query(
          `UPDATE integration_calls SET state = 'delivered', response_status = 200, document_id = $2, latency_ms = $3, response_body = $4, updated_at = now() WHERE id = $1`,
          [callId, documentId, Date.now() - recordStarted, JSON.stringify(record).slice(0, 4000)],
        );
        if (documentId) created.push(documentId);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await this.pool.query(`UPDATE integration_calls SET state = 'dead', error = $2, latency_ms = $3, updated_at = now() WHERE id = $1`, [callId, message.slice(0, 2000), Date.now() - recordStarted]);
        throw err;
      }
    }
    return { url, status, records: records.length, created: created.length, skipped, documents: created };
  };
try { ODataSourceService.prototype.pull = __proto_ODataSourceService_pull; } catch { queueMicrotask(() => { ODataSourceService.prototype.pull = __proto_ODataSourceService_pull; }); }

const __proto_ODataSourceService_moduleRecords: ODataSourceService['moduleRecords'] = async function(this: ODataSourceService, p: Principal, integrationId: string, sourceId: string, f: { q?: string; limit: number; offset: number }) {
    this.assertModuleRole(p);
    const usable = await this.integrations.assertUsable(p, integrationId);
    if (!can(p, 'archive.view', usable.siteId ?? undefined) && !usable.mine && !can(p, 'admin.integrations')) {
      throw forbidden('Navision modules are not open to your account');
    }
    const loaded = await this.load(integrationId, sourceId);
    const source = loaded.source;
    const url = this.pullUrl(source, 200);
    const started = Date.now();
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
      throw conflict(status === 401 || status === 403 ? 'Navision refused the sign-in on this connection' : `Navision answered ${status}`);
    }
    let records: Record<string, unknown>[];
    try {
      records = readPage(JSON.parse(text) as unknown).records;
    } catch {
      throw conflict('Navision did not answer with records');
    }
    const keyField = String(source.key_field ?? 'id');
    const items = records.map((record) => {
      const fields: Record<string, string> = {};
      for (const [name, value] of Object.entries(record)) {
        if (name === '__metadata' || name.startsWith('@odata')) continue;
        const textValue = asText(value) ?? isoDate(value) ?? null;
        if (textValue !== null) fields[name] = textValue.slice(0, 500);
      }
      return { key: asText(record[keyField]) ?? '', fields };
    });
    const q = f.q?.trim().toLowerCase();
    const filtered = q ? items.filter((r) => Object.values(r.fields).some((v) => v.toLowerCase().includes(q))) : items;
    await withTransaction(this.pool, async (tx) => {
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'integration',
        entityId: integrationId,
        action: 'browse_nav_module',
        before: null,
        after: { sourceId, entitySet: String(source.entity_set), records: records.length, shown: filtered.length, latencyMs: Date.now() - started },
      });
    });
    return {
      items: filtered.slice(f.offset, f.offset + f.limit),
      total: filtered.length,
      truncated: records.length >= 200,
      keyField,
      entitySet: String(source.entity_set),
      writable: usable.mine || can(p, 'admin.integrations'),
      latencyMs: Date.now() - started,
    };
  };
try { ODataSourceService.prototype.moduleRecords = __proto_ODataSourceService_moduleRecords; } catch { queueMicrotask(() => { ODataSourceService.prototype.moduleRecords = __proto_ODataSourceService_moduleRecords; }); }
