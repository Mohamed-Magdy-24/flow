import { createHash } from 'node:crypto';
import { conflict, forbidden, invalid, notFound } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { mayUseBoundConnection, paperMatchesConnection } from '../../domain/factory-binding.js';
import { CALL_STOPPED_BY_REVOKED_CONNECTION } from '../integration-core.js';
import { IntegrationDispatchService } from './part_0.js';

const __proto_IntegrationDispatchService_receiveWebhook: IntegrationDispatchService['receiveWebhook'] = async function(this: IntegrationDispatchService, token: string, payload: unknown, headers: Record<string, string>) {
    const hash = createHash('sha256').update(token).digest('hex');
    const found = await this.pool.query(
      `SELECT t.id AS token_id, t.integration_id, t.owner_user_id AS token_owner, t.revoked_at AS token_revoked_at,
              i.enabled, i.revoked_at, i.revoked_reason, i.owner_user_id, i.site_id
       FROM integration_tokens t JOIN integrations i ON i.id = t.integration_id
       WHERE t.token_hash = $1`,
      [hash],
    );
    if (found.rowCount === 0) throw notFound('Unknown webhook token');
    const connection = found.rows[0];
    const integrationId = connection.integration_id as string;
    // A revoked connection says so, with the reason on it, instead of looking like an address that never existed.
    if (connection.revoked_at) throw conflict('This connection is revoked', { reason: CALL_STOPPED_BY_REVOKED_CONNECTION, revokedReason: (connection.revoked_reason as string | null) ?? 'revoked' });
    if (connection.token_revoked_at) throw conflict('This token has been revoked', { reason: 'token_revoked' });
    if (!connection.enabled) throw conflict('This connection is turned off', { reason: 'connection_disabled' });
    // A token on a factory-bound connection (legacy, or issued by an
    // administrator owner) stops with the link: owner inactive, factory
    // deactivated, or owner no longer reaching the factory refuses here.
    if (connection.site_id) {
      const live = await this.pool.query(
        `SELECT 1 FROM sites s JOIN users owner ON owner.id = $2 AND owner.status = 'active'
          WHERE s.id = $1 AND s.active
            AND (EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = owner.id AND us.site_id = s.id)
              OR EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                          WHERE ur.user_id = owner.id AND r.all_sites))`,
        [connection.site_id, connection.owner_user_id],
      );
      if (!live.rows.length) throw conflict('This connection belongs to a factory its owner no longer reaches', { reason: 'factory_not_reached' });
    }
    const mapping = await this.pool.query(
      `SELECT * FROM integration_mappings
       WHERE integration_id = $1 AND target_kind <> 'push_document'
       ORDER BY created_at LIMIT 1`,
      [integrationId],
    );
    if (mapping.rowCount === 0) throw invalid('This connection has no mapping, so there is nothing to do with the payload', { mapping: 'missing' });
    const map = mapping.rows[0];
    const body = (payload ?? {}) as Record<string, unknown>;
    for (const field of (map.required_fields as string[]) ?? []) {
      if (body[field] === undefined) throw invalid(`The payload is missing ${field}`, { payload: `missing_${field}` });
    }
    // A key is how a repeat of the same event is recognised. Cutting a long one short would make two
    // different events look like one, so the second would be dropped as a duplicate of the first.
    const rawKey = String(body[map.idempotency_field as string] ?? headers['x-idempotency-key'] ?? '');
    if (rawKey.length > 200) {
      throw invalid('The idempotency key is longer than 200 characters, so two events could not be told apart', { payload: 'idempotency_key_too_long' });
    }
    const key = rawKey || null;
    if (key) {
      const seen = await this.pool.query(
        `SELECT id FROM integration_calls WHERE integration_id = $1 AND idempotency_key = $2 AND state = 'delivered'`,
        [integrationId, key],
      );
      if (seen.rowCount !== 0) {
        await this.pool.query('UPDATE integration_tokens SET last_used_at = now() WHERE id = $1', [connection.token_id]);
        return { status: 'duplicate', callId: seen.rows[0].id as string };
      }
    }
    const started = Date.now();
    const call = await this.pool.query(
      `INSERT INTO integration_calls (integration_id, direction, event, idempotency_key, request, state, attempt, actor_user_id, owner_user_id)
       VALUES ($1, 'inbound', $2, $3, $4, 'pending', 1, $5, $5) RETURNING id`,
      [integrationId, map.target_kind as string, key, JSON.stringify(body), (connection.owner_user_id as string | null) ?? (connection.token_owner as string | null)],
    );
    const callId = call.rows[0].id as string;
    try {
      const documentId = await this.applyMapping(map, body, found.rows[0].token_id as string, integrationId);
      await this.pool.query(
        `UPDATE integration_calls SET state = 'delivered', response_status = 200, document_id = $2, latency_ms = $3, updated_at = now() WHERE id = $1`,
        [callId, documentId, Date.now() - started],
      );
      await this.pool.query('UPDATE integration_tokens SET last_used_at = now() WHERE id = $1', [connection.token_id]);
      await this.recordHealth(integrationId, true, null);
      return { status: 'accepted', callId };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.pool.query(
        `UPDATE integration_calls SET state = 'dead', error = $2, latency_ms = $3, updated_at = now() WHERE id = $1`,
        [callId, message.slice(0, 2000), Date.now() - started],
      );
      await this.recordHealth(integrationId, false, message);
      throw err;
    }
  };
try { IntegrationDispatchService.prototype.receiveWebhook = __proto_IntegrationDispatchService_receiveWebhook; } catch { queueMicrotask(() => { IntegrationDispatchService.prototype.receiveWebhook = __proto_IntegrationDispatchService_receiveWebhook; }); }

const __proto_IntegrationDispatchService_send: IntegrationDispatchService['send'] = async function(this: IntegrationDispatchService, p: Principal, integrationId: string, paper: { id: string; number?: string | null; typeId?: string | null; status?: string | null; siteId?: string | null; amount?: string | null; currency?: string | null; summary?: string | null }) {
    const row = await this.loadConnection(integrationId);
    this.assertLive(row);
    // A personal link sends only for its owner; a share on one (legacy rows
    // aside, sharing is refused) never carries another person's paper.
    const usable = row.owner_user_id === p.id || (row.site_id === null && (await this.sharedWith(p, integrationId)) !== null);
    if (!usable) throw forbidden('This connection is not yours and has not been shared with you');
    if (!mayUseBoundConnection(p, row.site_id)) throw forbidden('This connection belongs to a factory outside your access');
    if (row.site_id) this.requireOwnAccountRight(p, row.site_id);
    // The paper's factory is read from the paper, never taken from the caller.
    const paperRow = await this.pool.query('SELECT site_id FROM documents WHERE id = $1', [paper.id]);
    if (!paperMatchesConnection(row.site_id, (paperRow.rows[0]?.site_id as string | null) ?? null)) {
      throw invalid('This connection is bound to one factory and cannot send a paper of another factory', { siteId: 'factory_mismatch' });
    }
    if (!row.enabled) throw conflict('This connection is turned off', { reason: 'connection_disabled' });
    const queued = await this.enqueue(
      'document.send',
      integrationId,
      paper.id,
      {
        document: {
          id: paper.id,
          number: paper.number ?? null,
          typeId: paper.typeId ?? null,
          status: paper.status ?? null,
          site: paper.siteId ?? null,
          amount: paper.amount ?? null,
          currency: paper.currency ?? null,
          summary: paper.summary ?? null,
        },
        sentBy: p.id,
        connection: row.code,
      },
      null,
      p,
    );
    if (queued === 0) throw invalid('This connection has no outbound address to send through', { integrationId: 'no_endpoint' });
    await this.audit.append(this.pool, {
      actorId: p.id,
      entity: 'integration',
      entityId: integrationId,
      action: 'use',
      before: null,
      after: { documentId: paper.id, event: 'document.send', ownerUserId: row.owner_user_id, viaShare: row.owner_user_id !== p.id },
    });
    return { queued };
  };
try { IntegrationDispatchService.prototype.send = __proto_IntegrationDispatchService_send; } catch { queueMicrotask(() => { IntegrationDispatchService.prototype.send = __proto_IntegrationDispatchService_send; }); }
