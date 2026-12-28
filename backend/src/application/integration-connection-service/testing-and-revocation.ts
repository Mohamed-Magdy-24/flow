import { createHash, randomBytes } from 'node:crypto';
import { conflict, forbidden, invalid, notFound } from '../../shared/errors.js';
import { can } from '../../domain/capabilities.js';
import { type Principal } from '../../domain/authorization.js';
import { boundConnectionUsableBy, isPersonalLink } from '../../domain/factory-binding.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { CALL_STOPPED_BY_REVOKED_SHARE, REVOKE_REASONS, revokeConnectionInTx, type RevokeReason } from '../integration-core.js';
import { DestinationNotApprovedError } from '../outbound-destination-service.js';
import { IntegrationConnectionService } from './integration-connection-service.js';
import { resolveSealedHeaders } from '../sealed-headers-store.js';
import { HeadersUnsealableError, type SealedHeadersRow } from '../../domain/sealed-headers.js';

export const __IntegrationConnectionService_test: IntegrationConnectionService['test'] = async function(this: IntegrationConnectionService, p: Principal, integrationId: string) {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    this.assertLive(row);
    if (!boundConnectionUsableBy(p, row.owner_user_id, row.site_id)) {
      throw forbidden('This connection belongs to a factory outside your access');
    }
    if (row.site_id) this.requireOwnAccountRight(p, row.site_id);
    const endpoint = await this.pool.query(
      `SELECT id, url, method, flow_endpoint_headers_sealed(id) AS headers_sealed, timeout_ms, flow_endpoint_secret_cipher(id) AS secret_cipher FROM integration_endpoints
       WHERE integration_id = $1 AND direction = 'outbound' AND url IS NOT NULL ORDER BY created_at LIMIT 1`,
      [integrationId],
    );
    const ep = endpoint.rows[0];
    if (!ep) throw invalid('This connection has no outbound address to test', { endpoint: 'missing' });
    // Fail-closed: unopenable stored headers stop the test instead of
    // sending it without the credentials the endpoint was configured with.
    let epHeaders: {[key: string]: string};
    try {
      epHeaders = await resolveSealedHeaders(this.pool, this.secrets, 'integration_endpoints', ep.id as string, ep.headers_sealed as SealedHeadersRow | null);
    } catch (err) {
      if (err instanceof HeadersUnsealableError) throw invalid(err.message, { headers: 'unsealable' });
      throw err;
    }
    const body = { event: 'connection.test', connection: row.code, at: new Date().toISOString() };
    // Pending/revoked destination: zero outbound, reported as the test result.
    let destination;
    try {
      destination = await this.destinations.requireApproved(ep.url as string, 'integration_endpoint', p.id);
    } catch (err) {
      if (!(err instanceof DestinationNotApprovedError)) throw err;
      const result = { ok: false, status: null, text: '', latencyMs: 0, error: err.message };
      await this.recordHealth(integrationId, false, result.error);
      return { ok: false, status: null, latencyMs: 0, error: result.error };
    }
    const result = await this.transport.attempt({
      url: ep.url as string,
      destination,
      method: (ep.method as string) ?? 'POST',
      headers: epHeaders,
      timeoutMs: (ep.timeout_ms as number) ?? 10_000,
      secretCipher: (ep.secret_cipher as string | null) ?? null,
      body,
    });
    await this.pool.query(
      `INSERT INTO integration_calls (integration_id, endpoint_id, direction, event, endpoint_url, request, response_status, response_body, latency_ms, attempt, state, error, actor_user_id, owner_user_id)
       VALUES ($1,$2,'outbound','connection.test',$3,$4,$5,$6,$7,1,$8,$9,$10,$11)`,
      [
        integrationId,
        ep.id as string,
        ep.url as string,
        JSON.stringify(body),
        result.status,
        result.text.slice(0, 4000),
        result.latencyMs,
        result.ok ? 'delivered' : 'dead',
        result.ok ? null : result.error,
        p.id,
        row.owner_user_id,
      ],
    );
    await this.recordHealth(integrationId, result.ok, result.error);
    return { ok: result.ok, status: result.status, latencyMs: result.latencyMs, error: result.error };
  };

export const __IntegrationConnectionService_revokeShare: IntegrationConnectionService['revokeShare'] = async function(this: IntegrationConnectionService, p: Principal, integrationId: string, shareId: string) {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    return withTransaction(this.pool, async (tx) => {
      const r = await tx.query(
        `UPDATE integration_shares SET revoked_at = now(), revoked_by_user_id = $3
         WHERE id = $1 AND integration_id = $2 AND revoked_at IS NULL RETURNING id`,
        [shareId, integrationId, p.id],
      );
      if (r.rowCount === 0) throw notFound('Share not found');
      const stopped = await tx.query(
        `WITH stopped AS (
           UPDATE integration_calls SET state = 'dead', error = $2, next_attempt_at = NULL, updated_at = now()
           WHERE share_id = $1 AND direction = 'outbound' AND state IN ('pending', 'failed')
           RETURNING id
         ) SELECT count(*)::int AS n FROM stopped`,
        [shareId, CALL_STOPPED_BY_REVOKED_SHARE],
      );
      await this.audit.append(tx, { actorId: p.id, entity: 'integration', entityId: integrationId, action: 'revoke_share', before: { shareId }, after: { shareId, stoppedCalls: stopped.rows[0].n } });
      return { stopped: stopped.rows[0].n as number };
    });
  };

export const __IntegrationConnectionService_issueToken: IntegrationConnectionService['issueToken'] = async function(this: IntegrationConnectionService, p: Principal, integrationId: string, label: string) {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    this.assertLive(row);
    // Endpoints and webhook tokens are company configuration: a personal
    // link carries its owner's source only, never an address Flow posts
    // papers to or a token an outsider posts in on.
    if (isPersonalLink(row.site_id) && !this.isIntegrationAdmin(p)) {
      throw forbidden('A personal link cannot carry endpoints or webhook tokens; those belong to a company connection');
    }
    if (!boundConnectionUsableBy(p, row.owner_user_id, row.site_id)) {
      throw forbidden('This connection belongs to a factory outside your access');
    }
    const token = `flow_${randomBytes(24).toString('base64url')}`;
    const hash = createHash('sha256').update(token).digest('hex');
    await withTransaction(this.pool, async (tx) => {
      await tx.query('INSERT INTO integration_tokens (integration_id, label, token_hash, owner_user_id) VALUES ($1,$2,$3,$4)', [integrationId, label.trim().slice(0, 80), hash, p.id]);
      await this.audit.append(tx, { actorId: p.id, entity: 'integration', entityId: integrationId, action: 'issue_token', before: null, after: { label } });
    });
    return { token };
  };

export const __IntegrationConnectionService_revoke: IntegrationConnectionService['revoke'] = async function(this: IntegrationConnectionService, p: Principal, integrationId: string, reason?: RevokeReason) {
    const row = await this.loadConnection(integrationId);
    const owner = row.owner_user_id === p.id;
    if (!owner && !can(p, 'admin.integrations')) throw forbidden('Only the person whose connection this is can stop it');
    if (row.revoked_at) throw conflict('This connection is already revoked', { reason: row.revoked_reason ?? 'revoked' });
    const code: RevokeReason = reason ?? (owner ? 'owner_revoked' : 'admin_revoked');
    if (!REVOKE_REASONS.includes(code)) throw invalid('That is not a reason this installation knows', { reason: 'unknown' });
    return withTransaction(this.pool, async (tx) => {
      const stopped = await revokeConnectionInTx(tx, integrationId, code, p.id);
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'integration',
        entityId: integrationId,
        action: 'revoke',
        before: { ownerUserId: row.owner_user_id },
        after: { reason: code, stoppedCalls: stopped.stoppedCalls, revokedTokens: stopped.revokedTokens },
      });
      return { stopped: stopped.stoppedCalls };
    });
  };
