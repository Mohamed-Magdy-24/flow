import { request as httpRequest, Agent as HttpAgent } from 'node:http';
import { request as httpsRequest, Agent as HttpsAgent } from 'node:https';
import { OutboundRefused, MAX_RESPONSE_BYTES } from '../../shared/pinned-outbound.js';
import { conflict } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { ODataSourceService } from './part_0.js';
import type { WriteBackInput } from './part_5.js';

const __proto_ODataSourceService_rawRequest: ODataSourceService['rawRequest'] = function(this: ODataSourceService, url: string, init: { method: string; headers: Record<string, string>; body?: string }, signal: AbortSignal, agent: HttpAgent | HttpsAgent) {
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
  };
try { ODataSourceService.prototype.rawRequest = __proto_ODataSourceService_rawRequest; } catch { queueMicrotask(() => { ODataSourceService.prototype.rawRequest = __proto_ODataSourceService_rawRequest; }); }

const __proto_ODataSourceService_usableSources: ODataSourceService['usableSources'] = async function(this: ODataSourceService, p: Principal) {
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
  };
try { ODataSourceService.prototype.usableSources = __proto_ODataSourceService_usableSources; } catch { queueMicrotask(() => { ODataSourceService.prototype.usableSources = __proto_ODataSourceService_usableSources; }); }

const __proto_ODataSourceService_writeBack: ODataSourceService['writeBack'] = async function(this: ODataSourceService, p: Principal, integrationId: string, sourceId: string, input: WriteBackInput) {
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
  };
try { ODataSourceService.prototype.writeBack = __proto_ODataSourceService_writeBack; } catch { queueMicrotask(() => { ODataSourceService.prototype.writeBack = __proto_ODataSourceService_writeBack; }); }

const __proto_ODataSourceService_recordCall: ODataSourceService['recordCall'] = async function(this: ODataSourceService, integrationId: string, url: string, event: string, idempotencyKey: string | null, request: unknown, responseStatus: number | null, state: 'pending' | 'delivered' | 'failed' | 'dead', error: string | null, latencyMs: number | null, responseBody: string | null, attribution?: { actorId: string; ownerId: string | null; shareId: string | null }) {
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
  };
try { ODataSourceService.prototype.recordCall = __proto_ODataSourceService_recordCall; } catch { queueMicrotask(() => { ODataSourceService.prototype.recordCall = __proto_ODataSourceService_recordCall; }); }

const __proto_ODataSourceService_send: ODataSourceService['send'] = async function(this: ODataSourceService, source: Record<string, unknown>, request: { url: string; method: string; values: Record<string, unknown> }) {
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
  };
try { ODataSourceService.prototype.send = __proto_ODataSourceService_send; } catch { queueMicrotask(() => { ODataSourceService.prototype.send = __proto_ODataSourceService_send; }); }

const __proto_ODataSourceService_headersFor: ODataSourceService['headersFor'] = function(this: ODataSourceService, source: Record<string, unknown>) {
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
  };
try { ODataSourceService.prototype.headersFor = __proto_ODataSourceService_headersFor; } catch { queueMicrotask(() => { ODataSourceService.prototype.headersFor = __proto_ODataSourceService_headersFor; }); }
