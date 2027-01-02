import { pinnedRequest, OutboundRefused } from '../../shared/pinned-outbound.js';
import { invalid, notFound } from '../../shared/errors.js';
import { isDependencyFailureStatus } from '../../shared/circuit-breaker.js';
import { type Principal } from '../../domain/authorization.js';
import { ntlmChallengeFrom, ntlmType1, ntlmType3, parseNtlmChallenge } from '../../domain/ntlm.js';
import { judgeOutboundUrl } from '../../domain/outbound-url.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { ODataSourceService } from './odata-source-service.js';
import type { SourceInput, SourceAuthMode } from './auth-and-source-inputs.js';
import { headerWriteError, sealHeadersForStorage } from '../../domain/sealed-headers.js';
import { assertNavisionLinkShape } from './navision-link-rules.js';

export const __ODataSourceService_add: ODataSourceService['add'] = async function(this: ODataSourceService, p: Principal, integrationId: string, input: SourceInput) {
    const { siteId } = await this.integrations.assertOwnerOf(p, integrationId);
    // Judged again here, not only in the input schema: this service is the boundary, and a caller
    // that skips the schema must not be able to save an address the policy refuses.
    const verdict = judgeOutboundUrl(input.serviceUrl);
    if (!verdict.ok) throw invalid(verdict.reason, { serviceUrl: 'blocked' });
    // A password or access key over plain http to a public address would cross
    // the internet readable. On the LAN it is how NAV is usually reached, so it
    // is warned about (the urlWarning), not refused.
    const authMode: SourceAuthMode = input.authMode ?? (input.secret ? 'bearer' : 'none');
    await assertNavisionLinkShape(this.destinations, p, input, authMode, siteId);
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
    // Headers are write-only credential material (migration 122), sealed
    // whole like the secret; a masked value echoed back is refused.
    const headerError = headerWriteError(input.headers);
    if (headerError) throw invalid('These headers cannot be stored as given', { headers: headerError });
    if (Object.keys(input.headers).length > 0 && !this.secrets.available) {
      throw invalid('This installation has no INTEGRATION_SECRET_KEY, so headers cannot be stored safely', { headers: 'no_key' });
    }
    const sealedHeaders = sealHeadersForStorage(this.secrets, input.headers);
    return withTransaction(this.pool, async (tx) => {
      const integration = await tx.query('SELECT id FROM integrations WHERE id = $1', [integrationId]);
      if (integration.rowCount === 0) throw notFound('Integration not found');
      const r = await tx.query(
        `INSERT INTO integration_sources (integration_id, kind, name, service_url, entity_set, filter, select_fields, order_by, top_limit, key_field, headers, headers_cipher, secret_cipher, auth_mode, auth_username, auth_domain, archive_title_field, archive_date_field, archive_type_field)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING id`,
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
          JSON.stringify(sealedHeaders.stored),
          sealedHeaders.cipher,
          input.secret ? this.secrets.seal(input.secret) : null,
          authMode,
          input.authUsername?.trim() || null,
          input.authDomain?.trim() || null,
          input.archiveTitleField?.trim() || null,
          input.archiveDateField?.trim() || null,
          input.archiveTypeField?.trim() || null,
        ],
      );
      // Saving a source registers its destination as pending; the source
      // makes zero outbound calls until an administrator approves it.
      const destination = await this.destinations.ensurePending(input.serviceUrl, 'odata_source', p.id, tx);
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'integration',
        entityId: integrationId,
        action: 'add_source',
        before: null,
        after: { kind: input.kind, name: input.name, serviceUrl: input.serviceUrl, entitySet: input.entitySet, authMode, authUsername: input.authUsername ?? null, hasSecret: Boolean(input.secret), destinationId: destination.id, destinationStatus: destination.status },
      });
      return { id: r.rows[0].id as string, warning: verdict.warning, destination: { id: destination.id, status: destination.status } };
    });
  };

export const __ODataSourceService_callSource: ODataSourceService['callSource'] = async function(this: ODataSourceService, url: string, init: { method?: string; headers: {[key: string]: string}; body?: string }, signal: AbortSignal, source?: {[key: string]: unknown}) {
    const auth = source ? this.authFor(source) : null;
    const method = init.method ?? 'GET';
    // Pinned outbound: resolved once per hop, every answer judged, socket
    // dials only a judged address (DNS rebinding closed). A LAN NAV address
    // is explicit administrator configuration, audit-logged on save; metadata
    // endpoints are refused however the name resolves. The breaker wraps the
    // whole pinned exchange; a policy refusal is Flow's verdict, not an outage.
    const run = async (): Promise<{ status: number; headers: {[key: string]: string}; text: string }> => {
      const ntlm = auth?.mode === 'ntlm' && auth.secret && init.headers.authorization === undefined && !this.net.fetchImpl;
      // The gate runs before the breaker/dial: pending or revoked means the
      // secret is never even put on a socket. The destination is resolved
      // from the service root, so record paths below it are contained.
      const destination = await this.destinations.requireApproved(
        source?.service_url ? String(source.service_url) : url,
        'odata_source',
      );
      return pinnedRequest(
        url,
        {
          destination,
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
  };
