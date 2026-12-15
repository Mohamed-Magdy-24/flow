import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import type pg from 'pg';
import { z } from 'zod';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { type Principal } from '../domain/authorization.js';
import { readPage } from '../domain/odata-records.js';
import { isBlockedAddress, judgeOutboundUrl } from '../domain/outbound-url.js';
import { can } from '../domain/capabilities.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { IntegrationSecret } from '../infrastructure/security/integration-secret.js';
import type { IntegrationService } from './integration-service.js';

/**
 * A pull source: an external system Flow reads from on demand, and writes a single value back to when the
 * service allows it. OData v4 is the kind that matters for an ERP such as NAV. Everything about the source
 * (address, record set, filter, key, mapping) is configuration, so the same code serves any OData service.
 *
 * The address is the one piece of configuration that makes the server call out, so it is judged by the
 * outbound-address policy (domain/outbound-url.ts) twice: when it is saved, and again before every
 * request — including each redirect hop and each address the hostname resolves to. A LAN address is
 * allowed and warned about, because that is where NAV lives; a cloud metadata address never is.
 */

export const sourceInput = z
  .object({
    kind: z.literal('odata').default('odata'),
    name: z.string().trim().min(1).max(120),
    serviceUrl: z
      .string()
      .url()
      .max(2000)
      .superRefine((value, ctx) => {
        const verdict = judgeOutboundUrl(value);
        if (!verdict.ok) ctx.addIssue({ code: z.ZodIssueCode.custom, message: verdict.reason });
      }),
    entitySet: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_]{0,80}$/),
    filter: z.string().max(2000).nullable().optional(),
    selectFields: z.string().max(1000).nullable().optional(),
    orderBy: z.string().max(200).nullable().optional(),
    top: z.number().int().min(1).max(200).default(10),
    keyField: z.string().trim().min(1).max(60).default('id'),
    headers: z.record(z.string(), z.string().max(1000)).default({}),
    /** Written once, never returned: the token the source asks for. */
    secret: z.string().min(1).max(4000).nullable().optional(),
  })
  .strict();

export const writeBackInput = z
  .object({
    key: z.string().trim().min(1).max(200),
    values: z.record(z.string(), z.unknown()),
  })
  .strict();

export type SourceInput = z.infer<typeof sourceInput>;
export type WriteBackInput = z.infer<typeof writeBackInput>;

export interface PullResult {
  url: string;
  status: number;
  records: number;
  created: number;
  skipped: number;
  documents: string[];
}

/** What a source answered one request: its status, its body, and the failure when it refused. */
export interface SourceAnswer {
  url: string;
  status: number;
  ok: boolean;
  body: string;
  failure: string | null;
}

export interface WriteBackResult {
  url: string;
  status: number;
  ok: boolean;
  body: string;
  callId: string;
}

export class ODataSourceService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly secrets: IntegrationSecret,
    private readonly integrations: IntegrationService,
    /** Seams for tests: how a hostname is resolved before a call, and the call itself. */
    private readonly net: {
      resolveHost?: (hostname: string) => Promise<readonly string[]>;
      fetchImpl?: typeof fetch;
    } = {},
  ) {}

  /**
   * One call to a source, under the outbound-address policy. The address as written was judged when
   * it was saved; here the hostname is also resolved and every answer judged, so a name that points
   * at a metadata address is refused even though the name itself looks harmless. Redirects are
   * followed by hand (at most three) so each hop is judged the same way, and the saved secret is
   * dropped when a redirect crosses to another origin: a source may send the server elsewhere, but
   * it may not take its credential with it.
   */
  private async callSource(url: string, init: { method?: string; headers: Record<string, string>; body?: string }, signal: AbortSignal): Promise<Response> {
    const resolveHost =
      this.net.resolveHost ?? (async (hostname: string) => (await lookup(hostname, { all: true, verbatim: true })).map((a) => a.address));
    const fetchImpl = this.net.fetchImpl ?? fetch;
    let current = url;
    let method = init.method ?? 'GET';
    let body = init.body;
    let headers = { ...init.headers };
    for (let hop = 0; ; hop += 1) {
      const verdict = judgeOutboundUrl(current);
      if (!verdict.ok) throw new Error(verdict.reason);
      const host = verdict.url.hostname.replace(/^\[|\]$/g, '');
      if (!isIP(host)) {
        let addresses: readonly string[];
        try {
          addresses = await resolveHost(host);
        } catch {
          throw new Error(`The source address ${host} could not be resolved`);
        }
        if (addresses.length === 0 || addresses.some((a) => isBlockedAddress(a))) {
          throw new Error('This source resolves to an address no source may point at');
        }
      }
      const res = await fetchImpl(current, { method, headers, ...(body === undefined ? {} : { body }), signal, redirect: 'manual' });
      const location = res.headers.get('location');
      if (![301, 302, 303, 307, 308].includes(res.status) || !location) return res;
      await res.body?.cancel().catch(() => undefined);
      if (hop >= 3) throw new Error('The source redirected too many times');
      const next = new URL(location, current);
      if (next.origin !== verdict.url.origin) {
        headers = Object.fromEntries(Object.entries(headers).filter(([name]) => name.toLowerCase() !== 'authorization'));
      }
      if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === 'POST')) {
        method = 'GET';
        body = undefined;
        headers = Object.fromEntries(Object.entries(headers).filter(([name]) => name.toLowerCase() !== 'content-type'));
      }
      current = next.toString();
    }
  }

  private require(p: Principal): void {
    if (!can(p, 'admin.integrations')) throw forbidden('Only the CFO, GM or administrator can configure integrations');
  }

  async add(p: Principal, integrationId: string, input: SourceInput): Promise<{ id: string; warning: string | null }> {
    await this.integrations.assertOwnerOf(p, integrationId);
    // Judged again here, not only in the input schema: this service is the boundary, and a caller
    // that skips the schema must not be able to save an address the policy refuses.
    const verdict = judgeOutboundUrl(input.serviceUrl);
    if (!verdict.ok) throw invalid(verdict.reason, { serviceUrl: 'blocked' });
    if (input.secret && !this.secrets.available) {
      throw invalid('This installation has no INTEGRATION_SECRET_KEY, so a secret cannot be stored safely', { secret: 'no_key' });
    }
    return withTransaction(this.pool, async (tx) => {
      const integration = await tx.query('SELECT id FROM integrations WHERE id = $1', [integrationId]);
      if (integration.rowCount === 0) throw notFound('Integration not found');
      const r = await tx.query(
        `INSERT INTO integration_sources (integration_id, kind, name, service_url, entity_set, filter, select_fields, order_by, top_limit, key_field, headers, secret_cipher)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
        [
          integrationId,
          input.kind,
          input.name.trim(),
          input.serviceUrl,
          input.entitySet,
          input.filter ?? null,
          input.selectFields ?? null,
          input.orderBy ?? null,
          input.top,
          input.keyField,
          JSON.stringify(input.headers),
          input.secret ? this.secrets.seal(input.secret) : null,
        ],
      );
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'integration',
        entityId: integrationId,
        action: 'add_source',
        before: null,
        after: { kind: input.kind, name: input.name, serviceUrl: input.serviceUrl, entitySet: input.entitySet, hasSecret: Boolean(input.secret) },
      });
      return { id: r.rows[0].id as string, warning: verdict.warning };
    });
  }

  async list(p: Principal, integrationId: string) {
    await this.integrations.assertOwnerOf(p, integrationId);
    const r = await this.pool.query(
      `SELECT id, kind, name, service_url, entity_set, filter, select_fields, order_by, top_limit, key_field, headers, (secret_cipher IS NOT NULL) AS has_secret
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
      hasSecret: x.has_secret as boolean,
      // Said on every read, not only at save time: a source saved before this policy existed, or by
      // someone else, still shows the administrator what the server will call.
      urlWarning: (() => {
        const verdict = judgeOutboundUrl(x.service_url as string);
        return verdict.ok ? verdict.warning : `This address is refused by the outbound-address policy: ${verdict.reason}`;
      })(),
    }));
  }

  /** The address the pull reads, with the OData query options the source carries. */
  private pullUrl(source: Record<string, unknown>): string {
    const base = String(source.service_url).replace(/\/+$/, '');
    const url = new URL(`${base}/${String(source.entity_set)}`);
    url.searchParams.set('$top', String(source.top_limit ?? 10));
    if (source.filter) url.searchParams.set('$filter', String(source.filter));
    if (source.select_fields) url.searchParams.set('$select', String(source.select_fields));
    if (source.order_by) url.searchParams.set('$orderby', String(source.order_by));
    return url.toString();
  }

  private headersFor(source: Record<string, unknown>): Record<string, string> {
    const headers: Record<string, string> = { accept: 'application/json', ...((source.headers as Record<string, string>) ?? {}) };
    const secret = this.secrets.open((source.secret_cipher as string | null) ?? null);
    if (secret) headers.authorization = `Bearer ${secret}`;
    return headers;
  }

  /**
   * Reads the record set and turns each record into a paper through the integration's create mapping.
   * The record's key is the idempotency key, so pulling the same set twice makes no second paper: the same
   * guarantee the inbound webhook gives, applied to a pull.
   */
  async pull(p: Principal, integrationId: string, sourceId: string): Promise<PullResult> {
    await this.integrations.assertOwnerOf(p, integrationId);
    const loaded = await this.load(integrationId, sourceId);
    const mapping = await this.pool.query(
      `SELECT * FROM integration_mappings WHERE integration_id = $1 AND target_kind = 'create_document' ORDER BY created_at LIMIT 1`,
      [integrationId],
    );
    if (mapping.rowCount === 0) throw invalid('This integration has no mapping that creates a paper, so a record has nowhere to go', { mapping: 'missing' });
    const map = mapping.rows[0];
    const url = this.pullUrl(loaded.source);
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    let status = 0;
    let text = '';
    try {
      const res = await this.callSource(url, { headers: this.headersFor(loaded.source) }, controller.signal);
      status = res.status;
      text = await res.text();
    } catch (err) {
      await this.recordCall(integrationId, url, 'odata.pull', null, { url }, null, 'dead', `The source could not be reached: ${(err as Error).message}`, Date.now() - started, null);
      throw conflict(`The OData source could not be reached: ${(err as Error).message}`);
    } finally {
      clearTimeout(timer);
    }
    if (status < 200 || status >= 300) {
      await this.recordCall(integrationId, url, 'odata.pull', null, { url }, status, 'dead', `HTTP ${status}: ${text.slice(0, 300)}`, Date.now() - started, text.slice(0, 2000));
      throw conflict(`The OData source answered ${status}: ${text.slice(0, 200)}`);
    }
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      await this.recordCall(integrationId, url, 'odata.pull', null, { url }, status, 'dead', 'The answer was not JSON', Date.now() - started, text.slice(0, 2000));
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
      const callId = await this.recordCall(integrationId, url, 'odata.pull', key, { url, record }, null, 'pending', null, null, null);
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
  }

  /**
   * Writes one value back to the source, at the record the key names. A service that does not allow writes
   * answers 403 (Microsoft's public Northwind does exactly that) and the refusal is written down with its real
   * status rather than reported as a success.
   */
  async writeBack(p: Principal, integrationId: string, sourceId: string, input: WriteBackInput): Promise<WriteBackResult> {
    await this.integrations.assertOwnerOf(p, integrationId);
    const loaded = await this.load(integrationId, sourceId);
    const base = String(loaded.source.service_url).replace(/\/+$/, '');
    const numericKey = /^-?\d+(\.\d+)?$/.test(input.key);
    const url = `${base}/${String(loaded.source.entity_set)}(${numericKey ? input.key : `'${input.key.replace(/'/g, "''")}'`})`;
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    let status = 0;
    let text = '';
    let failure: string | null = null;
    try {
      const res = await this.callSource(
        url,
        { method: 'PATCH', headers: { 'content-type': 'application/json', ...this.headersFor(loaded.source) }, body: JSON.stringify(input.values) },
        controller.signal,
      );
      status = res.status;
      text = await res.text().catch(() => '');
      if (res.status < 200 || res.status >= 300) failure = `HTTP ${status}: ${text.slice(0, 300)}`;
    } catch (err) {
      failure = (err as Error).message;
    } finally {
      clearTimeout(timer);
    }
    const callId = await this.recordCall(integrationId, url, 'odata.write', null, { key: input.key, values: input.values }, status || null, failure ? 'dead' : 'delivered', failure, Date.now() - started, text.slice(0, 2000));
    return { url, status, ok: failure === null, body: text.slice(0, 2000), callId };
  }

  /**
   * Sends one new record to a source, and answers with what the service really said. This is the push half
   * of the link: the record set, the fields and the credentials are all configuration. The call row belongs
   * to the caller, which knows the rule, the attempt and the retry schedule.
   */
  async createRecord(integrationId: string, sourceId: string, entitySet: string, values: Record<string, unknown>): Promise<SourceAnswer> {
    const loaded = await this.load(integrationId, sourceId);
    return this.send(loaded.source, { url: this.recordSetUrl(loaded.source, entitySet), method: 'POST', values });
  }

  /** Updates the record a key names, with the method the connection configures (OData v3 wants MERGE). */
  async updateRecord(integrationId: string, sourceId: string, entitySet: string, key: string, method: 'PATCH' | 'MERGE' | 'PUT', values: Record<string, unknown>): Promise<SourceAnswer> {
    const loaded = await this.load(integrationId, sourceId);
    return this.send(loaded.source, { url: this.recordUrl(loaded.source, entitySet, key), method, values });
  }

  /** The address of a record set on a source. */
  recordSetUrl(source: Record<string, unknown>, entitySet: string): string {
    return `${String(source.service_url).replace(/\/+$/, '')}/${entitySet}`;
  }

  /** The address of one record. A numeric key goes bare; anything else is an OData string literal. */
  recordUrl(source: Record<string, unknown>, entitySet: string, key: string): string {
    const numericKey = /^-?\d+(\.\d+)?$/.test(key);
    return `${this.recordSetUrl(source, entitySet)}(${numericKey ? key : `'${key.replace(/'/g, "''")}'`})`;
  }

  /** One request to a source, with its real status, body and failure. Nothing is recorded here. */
  private async send(source: Record<string, unknown>, request: { url: string; method: string; values: Record<string, unknown> }): Promise<SourceAnswer> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    let status = 0;
    let text = '';
    let failure: string | null = null;
    try {
      const res = await this.callSource(
        request.url,
        { method: request.method, headers: { 'content-type': 'application/json', ...this.headersFor(source) }, body: JSON.stringify(request.values) },
        controller.signal,
      );
      status = res.status;
      text = await res.text().catch(() => '');
      if (status < 200 || status >= 300) failure = `HTTP ${status}: ${text.slice(0, 300)}`;
    } catch (err) {
      failure = (err as Error).message;
    } finally {
      clearTimeout(timer);
    }
    return { url: request.url, status, ok: failure === null, body: text.slice(0, 4000), failure };
  }

  private async load(integrationId: string, sourceId: string): Promise<{ source: Record<string, unknown> }> {
    const r = await this.pool.query(
      `SELECT s.*, i.enabled FROM integration_sources s JOIN integrations i ON i.id = s.integration_id WHERE s.id = $1 AND s.integration_id = $2`,
      [sourceId, integrationId],
    );
    if (r.rowCount === 0) throw notFound('Source not found');
    if (!r.rows[0].enabled) throw conflict('This integration is turned off');
    return { source: r.rows[0] as Record<string, unknown> };
  }

  private async recordCall(
    integrationId: string,
    url: string,
    event: string,
    idempotencyKey: string | null,
    request: unknown,
    responseStatus: number | null,
    state: 'pending' | 'delivered' | 'failed' | 'dead',
    error: string | null,
    latencyMs: number | null,
    responseBody: string | null,
  ): Promise<string> {
    try {
      const r = await this.pool.query(
        `INSERT INTO integration_calls (integration_id, direction, event, endpoint_url, idempotency_key, request, response_status, response_body, latency_ms, state, error)
         VALUES ($1,'inbound',$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [integrationId, event, url, idempotencyKey, JSON.stringify(request), responseStatus, responseBody, latencyMs, state, error],
      );
      return r.rows[0].id as string;
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw conflict('This record has just been pulled');
      throw err;
    }
  }
}
