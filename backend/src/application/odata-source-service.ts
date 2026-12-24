import { request as httpRequest, Agent as HttpAgent } from 'node:http';
import { request as httpsRequest, Agent as HttpsAgent } from 'node:https';
import { pinnedRequest, OutboundRefused, MAX_RESPONSE_BYTES } from '../shared/pinned-outbound.js';
import type pg from 'pg';
import { z } from 'zod';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { CircuitBreakers, isDependencyFailureStatus, type CircuitBreakerOptions } from '../shared/circuit-breaker.js';
import { type Principal } from '../domain/authorization.js';
import { asText, isoDate, readPage } from '../domain/odata-records.js';
import { ntlmChallengeFrom, ntlmType1, ntlmType3, parseNtlmChallenge } from '../domain/ntlm.js';
import { judgeOutboundUrl } from '../domain/outbound-url.js';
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
    // A NAV record set may carry its company: Company('CRONUS')/Purchase_Invoice.
    entitySet: z.string().trim().max(200).regex(/^[A-Za-z][A-Za-z0-9_]*(?:\('[^']{1,80}'\))?(?:\/[A-Za-z][A-Za-z0-9_]*)*$/),
    filter: z.string().max(2000).nullable().optional(),
    selectFields: z.string().max(1000).nullable().optional(),
    orderBy: z.string().max(200).nullable().optional(),
    top: z.number().int().min(1).max(200).default(10),
    keyField: z.string().trim().min(1).max(60).default('id'),
    headers: z.record(z.string(), z.string().max(1000)).default({}),
    /**
     * How the source proves who it is. NAV decides this by its credential type:
     * Windows wants NTLM with the Windows username and password, NavUserPassword
     * wants Basic with the username and the web-service access key as password.
     * Bearer is for services that issue a token; none is for an open service.
     */
    authMode: z.enum(['none', 'bearer', 'basic', 'ntlm']).optional(),
    authUsername: z.string().trim().max(200).nullable().optional(),
    authDomain: z.string().trim().max(200).nullable().optional(),
    /** Which record fields the Navision archive view reads as title, date and type. */
    archiveTitleField: z.string().trim().max(80).nullable().optional(),
    archiveDateField: z.string().trim().max(80).nullable().optional(),
    archiveTypeField: z.string().trim().max(80).nullable().optional(),
    /** Written once, never returned: the password, access key or token the auth mode needs. */
    secret: z.string().min(1).max(4000).nullable().optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if ((v.authMode === 'basic' || v.authMode === 'ntlm') && !v.authUsername) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'This sign-in needs a username', path: ['authUsername'] });
    }
    if (v.authMode && v.authMode !== 'none' && !v.secret) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'This sign-in needs its password, access key or token', path: ['secret'] });
    }
  });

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

export type SourceAuthMode = 'none' | 'bearer' | 'basic' | 'ntlm';

/** The outcome of probing a source, named so the screen can say what to fix. */
export interface SourceTestResult {
  ok: boolean;
  diagnosis: 'ok' | 'auth' | 'not_found' | 'tls' | 'unreachable' | 'http' | 'not_odata';
  status: number;
  latencyMs: number;
  message: string;
}

/** One record of a Navision archive view, read live through the reader's own connection. */
export interface NavArchivePaper {
  key: string;
  title: string;
  date: string | null;
  type: string;
  fields: Record<string, string>;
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
      /** Breaker tuning for source outages; defaults fail fast after 5 consecutive failures for 30 s. */
      circuitBreaker?: CircuitBreakerOptions;
    } = {},
  ) {
    this.breakers = new CircuitBreakers(net.circuitBreaker);
  }

  /** One breaker per source origin, so a dead NAV stops being retried at full timeout while other sources keep working. */
  private readonly breakers: CircuitBreakers;

  /**
   * One call to a source, under the outbound-address policy. The address as written was judged when
   * it was saved; here the hostname is also resolved and every answer judged, so a name that points
   * at a metadata address is refused even though the name itself looks harmless. Redirects are
   * followed by hand (at most three) so each hop is judged the same way, and the saved secret is
   * dropped when a redirect crosses to another origin: a source may send the server elsewhere, but
   * it may not take its credential with it.
   */
  /** The credential a source carries, opened only for the call that needs it. */
  private authFor(source: Record<string, unknown>): { mode: SourceAuthMode; username: string; domain: string; secret: string | null } {
    const secret = this.secrets.open((source.secret_cipher as string | null) ?? null);
    const stored = String(source.auth_mode ?? '');
    const mode: SourceAuthMode =
      stored === 'none' || stored === 'basic' || stored === 'ntlm' || stored === 'bearer'
        ? stored
        : secret
          ? 'bearer'
          : 'none';
    return {
      mode,
      username: String(source.auth_username ?? ''),
      domain: String(source.auth_domain ?? ''),
      secret,
    };
  }

  private headersFor(source: Record<string, unknown>): Record<string, string> {
    // A configured Authorization header is dropped: the auth mode owns that
    // header, so a stale pasted token can never shadow the real credential.
    // Configured headers may not impersonate the transport or an internal
    // caller: authorization is owned by the auth mode, and host/cookie/
    // forwarding headers would let a source address one service while
    // claiming to be another. Dropped at call time, so legacy rows are safe.
    const refused = new Set(['authorization', 'host', 'cookie', 'content-length', 'transfer-encoding', 'connection', 'forwarded', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'x-real-ip']);
    const configured = Object.fromEntries(
      Object.entries((source.headers as Record<string, string>) ?? {}).filter(([name]) => !refused.has(name.toLowerCase())),
    );
    const headers: Record<string, string> = { accept: 'application/json', ...configured };
    const auth = this.authFor(source);
    if (auth.mode === 'bearer' && auth.secret) headers.authorization = `Bearer ${auth.secret}`;
    if (auth.mode === 'basic' && auth.secret) {
      // NavUserPassword: the username, and the web-service access key as the password.
      headers.authorization = `Basic ${Buffer.from(`${auth.username}:${auth.secret}`, 'utf8').toString('base64')}`;
    }
    return headers;
  }

  /**
   * One raw request over node:http(s) on a caller-owned agent. NTLM is bound
   * to the connection, so the negotiate and authenticate messages must travel
   * on the same socket — fetch cannot promise that, an agent with one socket can.
   */
  private rawRequest(
    url: string,
    init: { method: string; headers: Record<string, string>; body?: string },
    signal: AbortSignal,
    agent: HttpAgent | HttpsAgent,
  ): Promise<{ status: number; headers: Record<string, string>; text: string }> {
    const parsed = new URL(url);
    const send = parsed.protocol === 'https:' ? httpsRequest : httpRequest;
    return new Promise((resolve, reject) => {
      const req = send(
        parsed,
        { method: init.method, headers: init.headers, agent, signal },
        (res) => {
          const chunks: Buffer[] = [];
          let received = 0;
          res.on('data', (c: Buffer) => {
            received += c.length;
            if (received > MAX_RESPONSE_BYTES) {
              req.destroy();
              reject(new OutboundRefused(`The service answered with more than ${MAX_RESPONSE_BYTES} bytes, which is refused`));
              return;
            }
            chunks.push(c);
          });
          res.on('end', () => {
            const headers: Record<string, string> = {};
            for (const [name, value] of Object.entries(res.headers)) {
              headers[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value ?? '');
            }
            resolve({ status: res.statusCode ?? 0, headers, text: Buffer.concat(chunks).toString('utf8') });
          });
        },
      );
      req.on('error', reject);
      if (init.body !== undefined) req.write(init.body);
      req.end();
    });
  }

  /**
   * The network hop itself, on whichever transport the credential needs: NTLM over raw
   * node:http(s) on one socket, an injected fetch in tests, or raw http(s) otherwise.
   * Every transport returns the same shape, so the breaker judges them identically —
   * for NTLM only the final answer counts, never the 401 challenge in between.
   */
  private async callSource(
    url: string,
    init: { method?: string; headers: Record<string, string>; body?: string },
    signal: AbortSignal,
    source?: Record<string, unknown>,
  ): Promise<{ status: number; headers: Record<string, string>; text: string }> {
    const auth = source ? this.authFor(source) : null;
    const method = init.method ?? 'GET';
    // Pinned outbound: resolved once per hop, every answer judged, socket
    // dials only a judged address (DNS rebinding closed). A LAN NAV address
    // is explicit administrator configuration, audit-logged on save; metadata
    // endpoints are refused however the name resolves. The breaker wraps the
    // whole pinned exchange; a policy refusal is Flow's verdict, not an outage.
    const run = async (): Promise<{ status: number; headers: Record<string, string>; text: string }> => {
      const ntlm = auth?.mode === 'ntlm' && auth.secret && init.headers.authorization === undefined && !this.net.fetchImpl;
      return pinnedRequest(
        url,
        {
          policy: 'lan',
          method,
          headers: init.headers,
          ...(init.body === undefined ? {} : { body: init.body }),
          signal,
          ...(this.net.resolveHost ? { resolveHost: this.net.resolveHost } : {}),
          ...(this.net.fetchImpl ? { fetchImpl: this.net.fetchImpl } : {}),
          keepAliveSingleSocket: Boolean(ntlm),
        },
        ntlm
          ? async (agent, target) => {
              const negotiate = { ...init.headers, authorization: `NTLM ${ntlmType1(auth.domain)}` };
              let res = await this.rawRequest(target.toString(), { method, headers: negotiate, ...(init.body === undefined ? {} : { body: init.body }) }, signal, agent);
              const challengeToken = res.status === 401 ? ntlmChallengeFrom(res.headers['www-authenticate']) : null;
              if (challengeToken) {
                const authenticate = {
                  ...init.headers,
                  authorization: `NTLM ${ntlmType3(parseNtlmChallenge(challengeToken), {
                    username: auth.username,
                    password: auth.secret as string,
                    domain: auth.domain,
                  })}`,
                };
                res = await this.rawRequest(target.toString(), { method, headers: authenticate, ...(init.body === undefined ? {} : { body: init.body }) }, signal, agent);
              }
              return { ...res, ok: res.status >= 200 && res.status < 300, body: Buffer.from(res.text, 'utf8') };
            }
          : undefined,
      );
    };
    try {
      return await this.breakers.for(new URL(url).origin, 'The OData source').run(run, (answer) => isDependencyFailureStatus(answer.status));
    } catch (err) {
      if (err instanceof OutboundRefused) throw new Error(err.message);
      throw err;
    }
  }

  async add(p: Principal, integrationId: string, input: SourceInput): Promise<{ id: string; warning: string | null }> {
    await this.integrations.assertOwnerOf(p, integrationId);
    // Judged again here, not only in the input schema: this service is the boundary, and a caller
    // that skips the schema must not be able to save an address the policy refuses.
    const verdict = judgeOutboundUrl(input.serviceUrl);
    if (!verdict.ok) throw invalid(verdict.reason, { serviceUrl: 'blocked' });
    // A password or access key over plain http to a public address would cross
    // the internet readable. On the LAN it is how NAV is usually reached, so it
    // is warned about (the urlWarning), not refused.
    const authMode: SourceAuthMode = input.authMode ?? (input.secret ? 'bearer' : 'none');
    if ((authMode === 'basic' || authMode === 'ntlm') && verdict.url.protocol === 'http:') {
      const host = verdict.url.hostname.replace(/^\[|\]$/g, '');
      const local = host === 'localhost' || !host.includes('.') || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.)/.test(host);
      if (!local) {
        throw invalid('A username and password may only travel over https to an address outside the local network', { serviceUrl: 'insecure_auth' });
      }
    }
    if (input.secret && !this.secrets.available) {
      throw invalid('This installation has no INTEGRATION_SECRET_KEY, so a secret cannot be stored safely', { secret: 'no_key' });
    }
    return withTransaction(this.pool, async (tx) => {
      const integration = await tx.query('SELECT id FROM integrations WHERE id = $1', [integrationId]);
      if (integration.rowCount === 0) throw notFound('Integration not found');
      const r = await tx.query(
        `INSERT INTO integration_sources (integration_id, kind, name, service_url, entity_set, filter, select_fields, order_by, top_limit, key_field, headers, secret_cipher, auth_mode, auth_username, auth_domain, archive_title_field, archive_date_field, archive_type_field)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING id`,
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
          authMode,
          input.authUsername?.trim() || null,
          input.authDomain?.trim() || null,
          input.archiveTitleField?.trim() || null,
          input.archiveDateField?.trim() || null,
          input.archiveTypeField?.trim() || null,
        ],
      );
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'integration',
        entityId: integrationId,
        action: 'add_source',
        before: null,
        after: { kind: input.kind, name: input.name, serviceUrl: input.serviceUrl, entitySet: input.entitySet, authMode, authUsername: input.authUsername ?? null, hasSecret: Boolean(input.secret) },
      });
      return { id: r.rows[0].id as string, warning: verdict.warning };
    });
  }

  async list(p: Principal, integrationId: string) {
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
  }

  /** The address the pull reads, with the OData query options the source carries. */
  private pullUrl(source: Record<string, unknown>, top?: number): string {
    const base = String(source.service_url).replace(/\/+$/, '');
    const url = new URL(`${base}/${String(source.entity_set)}`);
    url.searchParams.set('$top', String(top ?? source.top_limit ?? 10));
    if (source.filter) url.searchParams.set('$filter', String(source.filter));
    if (source.select_fields) url.searchParams.set('$select', String(source.select_fields));
    if (source.order_by) url.searchParams.set('$orderby', String(source.order_by));
    return url.toString();
  }



  /**
   * Reads the record set and turns each record into a paper through the integration's create mapping.
   * The record's key is the idempotency key, so pulling the same set twice makes no second paper: the same
   * guarantee the inbound webhook gives, applied to a pull.
   */
  async pull(p: Principal, integrationId: string, sourceId: string): Promise<PullResult> {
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
        loaded.source,
      );
      status = res.status;
      text = res.text;
      if (res.status < 200 || res.status >= 300) failure = `HTTP ${status}: ${text.slice(0, 300)}`;
    } catch (err) {
      failure = (err as Error).message;
    } finally {
      clearTimeout(timer);
    }
    const callId = await this.recordCall(integrationId, url, 'odata.write', null, { key: input.key, values: input.values }, status || null, failure ? 'dead' : 'delivered', failure, Date.now() - started, text.slice(0, 2000), { actorId: p.id, ownerId: p.id, shareId: null });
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
        { method: request.method, headers: { 'content-type': 'application/json', ...this.headersFor(source) }, body: request.method === 'DELETE' ? undefined : JSON.stringify(request.values) },
        controller.signal,
        source,
      );
      status = res.status;
      text = res.text;
      if (status < 200 || status >= 300) failure = `HTTP ${status}: ${text.slice(0, 300)}`;
    } catch (err) {
      failure = (err as Error).message;
    } finally {
      clearTimeout(timer);
    }
    return { url: request.url, status, ok: failure === null, body: text.slice(0, 4000), failure };
  }


  /**
   * Probes a source with one record and names what answered: signed in, refused
   * the sign-in, no such record set, a certificate problem, or nothing there.
   * The first real NAV connection is where dialect and auth surprises live, so
   * the answer distinguishes them instead of one "failed". Audit-logged; the
   * secret is used on the server and never returned.
   */
  async test(p: Principal, integrationId: string, sourceId: string): Promise<SourceTestResult> {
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
  }

  /** The sources this person may read through: their own links, and company connections shared with them. */
  async usableSources(p: Principal) {
    const connections = await this.integrations.usable(p);
    if (connections.length === 0) return [];
    const r = await this.pool.query(
      `SELECT s.id, s.integration_id, s.name, s.entity_set, s.auth_mode, i.name_en, i.name_ar, i.owner_user_id, owner.full_name AS owner_name,
              i.site_id, site.name_en AS site_name_en, site.name_ar AS site_name_ar
       FROM integration_sources s
       JOIN integrations i ON i.id = s.integration_id
       LEFT JOIN sites site ON site.id = i.site_id
       LEFT JOIN users owner ON owner.id = i.owner_user_id
       WHERE s.integration_id = ANY($1::uuid[]) AND i.enabled AND i.revoked_at IS NULL
       ORDER BY i.code, s.created_at`,
      [connections.map((c) => c.id)],
    );
    return r.rows.map((x) => ({
      integrationId: x.integration_id as string,
      sourceId: x.id as string,
      name: x.name as string,
      entitySet: x.entity_set as string,
      authMode: (x.auth_mode as string) ?? 'bearer',
      connectionNameEn: x.name_en as string,
      connectionNameAr: x.name_ar as string,
      mine: x.owner_user_id === p.id,
      ownerName: (x.owner_name as string | null) ?? null,
      // Which factory a personal link belongs to, so a person linked to two
      // factories can tell their two archives apart in the picker.
      siteId: (x.site_id as string | null) ?? null,
      siteNameEn: (x.site_name_en as string | null) ?? null,
      siteNameAr: (x.site_name_ar as string | null) ?? null,
    }));
  }

  /**
   * The Navision archive: papers read live from NAV through the reader's own
   * connection, so NAV itself decides what that account may see — Flow stores
   * nothing and widens nothing. Filters apply to the page read (the source's
   * own filter and top still bound the read); `truncated` says the page was
   * full, so more may exist beyond it. Every browse is audit-logged with
   * whose connection carried it.
   */
  async browseArchive(
    p: Principal,
    integrationId: string,
    sourceId: string,
    f: { q?: string; type?: string; from?: string; to?: string; limit: number; offset: number },
  ): Promise<{ items: NavArchivePaper[]; total: number; truncated: boolean; mine: boolean; ownerName: string | null }> {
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
    let records: Record<string, unknown>[];
    try {
      records = readPage(JSON.parse(text) as unknown).records;
    } catch {
      throw conflict('Navision did not answer with records');
    }
    const pick = (record: Record<string, unknown>, configured: unknown, common: string[]): string | null => {
      const names = [typeof configured === 'string' && configured ? configured : null, ...common].filter(Boolean) as string[];
      for (const name of names) {
        const value = asText(record[name]);
        if (value) return value;
      }
      return null;
    };
    const papers: NavArchivePaper[] = records.map((record) => {
      const fields: Record<string, string> = {};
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
  }

  /**
   * The Navision modules this person may open: every published record set reachable through a
   * connection they own (their own NAV sign-in) or one shared with them, provided their Flow
   * role lets them link or browse at all. A module is a mirror, not a copy: records are read
   * live from NAV and writes go straight back, so both sides echo each other within the time
   * NAV itself takes to answer — there is no generic NAV push, so screens re-read on a short
   * poll. Only published services appear, and NAV's permission sets decide what the signed-in
   * NAV user may see or change inside each one; Flow widens nothing.
   */
  async modules(p: Principal) {
    if (!can(p, 'integrations.ownAccount') && !can(p, 'admin.integrations') && !can(p, 'archive.view')) return [];
    const sources = await this.usableSources(p);
    return sources.map((s) => ({ ...s, writable: s.mine || can(p, 'admin.integrations') }));
  }

  private assertModuleRole(p: Principal): void {
    if (!can(p, 'integrations.ownAccount') && !can(p, 'admin.integrations') && !can(p, 'archive.view')) {
      throw forbidden('Navision modules are not open to your account');
    }
  }

  /** One module's records, read live through the connection's own NAV sign-in. */
  async moduleRecords(p: Principal, integrationId: string, sourceId: string, f: { q?: string; limit: number; offset: number }) {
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
  }

  /**
   * Full control inside a permitted module: create, update or delete one record through the
   * person's own NAV sign-in (a shared connection is read-only here; an administrator may write
   * through a company connection). NAV answers with its real status — a module the NAV user may
   * not change refuses there, and that refusal is returned, never dressed as success. Every
   * write is recorded and audit-logged with the fields sent.
   */
  async moduleWrite(
    p: Principal,
    integrationId: string,
    sourceId: string,
    input: { action: 'create' | 'update' | 'delete'; key?: string; values?: Record<string, unknown> },
  ): Promise<{ ok: boolean; status: number; body: string; latencyMs: number }> {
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
    attribution?: { actorId: string; ownerId: string | null; shareId: string | null },
  ): Promise<string> {
    try {
      const r = await this.pool.query(
        `INSERT INTO integration_calls (integration_id, direction, event, endpoint_url, idempotency_key, request, response_status, response_body, latency_ms, state, error, actor_user_id, owner_user_id, share_id)
         VALUES ($1,'inbound',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
        [integrationId, event, url, idempotencyKey, JSON.stringify(request), responseStatus, responseBody, latencyMs, state, error, attribution?.actorId ?? null, attribution?.ownerId ?? null, attribution?.shareId ?? null],
      );
      return r.rows[0].id as string;
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw conflict('This record has just been pulled');
      throw err;
    }
  }
}
