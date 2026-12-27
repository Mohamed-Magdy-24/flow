import { renderJsonTemplate, resolveOwnPath } from '../../domain/json-template.js';
import { visibleSiteIds, type Principal } from '../../domain/authorization.js';
import { mayUseBoundConnection } from '../../domain/factory-binding.js';
import { can } from '../../domain/capabilities.js';
import { CALL_STOPPED_BY_REVOKED_CONNECTION, CALL_STOPPED_BY_REVOKED_SHARE, type CallRecord } from '../integration-core.js';
import { IntegrationDispatchService } from './part_0.js';

const __proto_IntegrationDispatchService_enqueue: IntegrationDispatchService['enqueue'] = async function(this: IntegrationDispatchService, event: string, integrationId: string | null, documentId: string | null, payload: Record<string, unknown>, nodeId?: string | null, actor?: Principal) {
    // The automation engine carries the same fields the person who caused the event may see.
    const body = documentId && actor ? await this.automationPayload(documentId, actor, payload) : payload;
    // No person, no connection: the queue is fed only by the connections somebody may use.
    if (!actor) return 0;
    // A node-scoped endpoint hears only its own node; an endpoint with no node hears every stage.
    const endpoints = await this.pool.query(
      `SELECT e.id, e.url, e.body_template, i.id AS integration_id, i.site_id AS connection_site_id, i.owner_user_id AS connection_owner, sh.id AS share_id
       FROM integration_endpoints e
       JOIN integrations i ON i.id = e.integration_id
       LEFT JOIN LATERAL (
         SELECT s.id FROM integration_shares s
         WHERE s.integration_id = i.id AND s.revoked_at IS NULL
           AND ((s.subject_kind = 'user' AND s.subject_user_id = $1)
             OR (s.subject_kind = 'role' AND s.subject_role = ANY($2::text[]))
             OR (s.subject_kind = 'site' AND ($6::bool OR s.subject_site_id = ANY($3::uuid[]))))
         ORDER BY s.created_at LIMIT 1
       ) sh ON true
       WHERE e.direction = 'outbound' AND i.enabled AND i.revoked_at IS NULL
         AND (i.owner_user_id = $1 OR (i.site_id IS NULL AND sh.id IS NOT NULL))
         AND ($4::uuid IS NULL OR i.id = $4)
         AND ($5::uuid IS NULL OR e.cycle_node_id IS NULL OR e.cycle_node_id = $5)
         AND (i.site_id IS NULL OR i.site_id = (SELECT site_id FROM documents WHERE id = $7::uuid))`,
      [actor.id, [...actor.roles], visibleSiteIds(actor) === 'all' ? [] : [...visibleSiteIds(actor)], integrationId, nodeId ?? null, visibleSiteIds(actor) === 'all', documentId],
    );
    let queued = 0;
    for (const endpoint of endpoints.rows) {
      if (!mayUseBoundConnection(actor, (endpoint.connection_site_id as string | null) ?? null)) continue;
      if (endpoint.connection_site_id && !can(actor, 'admin.integrations') && !can(actor, 'integrations.ownAccount', endpoint.connection_site_id as string)) continue;
      const rendered = renderTemplate((endpoint.body_template as string | null) ?? '{"event":"{{event}}","document":"{{document.id}}"}', { ...body, event });
      await this.pool.query(
        `INSERT INTO integration_calls (integration_id, endpoint_id, direction, event, endpoint_url, document_id, request, state, next_attempt_at, actor_user_id, owner_user_id, share_id)
         VALUES ($1,$2,'outbound',$3,$4,$5,$6,'pending', now(), $7, $8, $9)`,
        [endpoint.integration_id, endpoint.id, event, endpoint.url, documentId, JSON.stringify(rendered), actor.id, endpoint.connection_owner, endpoint.share_id],
      );
      queued += 1;
    }
    return queued;
  };
try { IntegrationDispatchService.prototype.enqueue = __proto_IntegrationDispatchService_enqueue; } catch { queueMicrotask(() => { IntegrationDispatchService.prototype.enqueue = __proto_IntegrationDispatchService_enqueue; }); }

const __proto_IntegrationDispatchService_calls: IntegrationDispatchService['calls'] = async function(this: IntegrationDispatchService, p: Principal, filter: { direction?: string; state?: string; integrationId?: string; documentId?: string; limit?: number }) {
    const admin = can(p, 'admin.integrations');
    const r = await this.pool.query(
      `SELECT c.id, c.integration_id, i.code AS connection_code, c.direction, c.event, c.endpoint_url, c.document_id,
              c.idempotency_key, c.request, c.response_status, c.response_body, c.latency_ms, c.attempt, c.state, c.error, c.created_at,
              c.actor_user_id, actor.full_name AS actor_name, c.owner_user_id, owner.full_name AS owner_name, c.share_id
       FROM integration_calls c
       LEFT JOIN integrations i ON i.id = c.integration_id
       LEFT JOIN users actor ON actor.id = c.actor_user_id
       LEFT JOIN users owner ON owner.id = c.owner_user_id
       WHERE ($1::text IS NULL OR c.direction = $1)
         AND ($2::text IS NULL OR c.state = $2)
         AND ($3::uuid IS NULL OR c.integration_id = $3)
         AND ($4::uuid IS NULL OR c.document_id = $4)
         AND ($5::bool OR c.owner_user_id = $6 OR c.actor_user_id = $6)
       ORDER BY c.created_at DESC LIMIT $7`,
      [filter.direction ?? null, filter.state ?? null, filter.integrationId ?? null, filter.documentId ?? null, admin, p.id, Math.min(filter.limit ?? 100, 200)],
    );
    const ownCodes = new Set([CALL_STOPPED_BY_REVOKED_CONNECTION, CALL_STOPPED_BY_REVOKED_SHARE, 'connection_disabled']);
    return r.rows.map((x) => {
      const mine = (x.owner_user_id as string | null) === p.id;
      const error = (x.error as string | null) ?? null;
      return {
        id: x.id as string,
        integrationId: (x.integration_id as string | null) ?? null,
        connectionCode: (x.connection_code as string | null) ?? null,
        direction: x.direction as 'inbound' | 'outbound',
        event: (x.event as string | null) ?? null,
        endpointUrl: (x.endpoint_url as string | null) ?? null,
        documentId: (x.document_id as string | null) ?? null,
        idempotencyKey: (x.idempotency_key as string | null) ?? null,
        request: mine ? x.request : null,
        responseStatus: (x.response_status as number | null) ?? null,
        responseBody: mine ? ((x.response_body as string | null) ?? null) : null,
        latencyMs: (x.latency_ms as number | null) ?? null,
        attempt: x.attempt as number,
        state: x.state as CallRecord['state'],
        error: mine || (error !== null && ownCodes.has(error)) ? error : null,
        createdAt: (x.created_at as Date).toISOString(),
        actor: { id: (x.actor_user_id as string | null) ?? null, name: (x.actor_name as string | null) ?? null },
        owner: { id: (x.owner_user_id as string | null) ?? null, name: (x.owner_name as string | null) ?? null },
        viaShareId: (x.share_id as string | null) ?? null,
        mine,
      };
    });
  };
try { IntegrationDispatchService.prototype.calls = __proto_IntegrationDispatchService_calls; } catch { queueMicrotask(() => { IntegrationDispatchService.prototype.calls = __proto_IntegrationDispatchService_calls; }); }

export function renderTemplate(template: string, values: Record<string, unknown>): Record<string, unknown> {
  return renderJsonTemplate(template, (path) => resolveOwnPath(values, path), { dropMissingExact: false });
}
