import { backoffSeconds, givesUpAfter } from '../../domain/integration-retry.js';
import { PaperPushService } from './part_0.js';

const __proto_PaperPushService_dispatchDue: PaperPushService['dispatchDue'] = async function(this: PaperPushService, limit = 20) {
    const pass: PushPass = { queued: 0, sent: 0, failed: 0, dead: 0, codes: 0 };
    // Pushes queued before the factory binding existed, or queued against a connection since
    // rebound, stop here with the reason on them instead of crossing factories. The same
    // stop applies when the personal link's owner lost the factory (or the factory was
    // deactivated) after queueing: their credentials no longer carry its papers.
    await this.pool.query(
      `UPDATE integration_calls c SET state = 'dead', next_attempt_at = NULL, updated_at = now(),
              error = 'Stopped: the connection is bound to a different factory than the paper'
       FROM integration_mappings m, integrations i, documents d
       WHERE c.event = 'paper.push' AND c.direction = 'outbound' AND c.state IN ('pending', 'failed')
         AND c.request->>'mappingId' ~ '^[0-9a-fA-F-]{36}$' AND m.id = (c.request->>'mappingId')::uuid AND i.id = c.integration_id AND d.id = c.document_id
         AND ((i.site_id IS NOT NULL AND i.site_id <> d.site_id) OR (m.site_id IS NOT NULL AND m.site_id <> d.site_id))`,
    );
    await this.pool.query(
      `UPDATE integration_calls c SET state = 'dead', next_attempt_at = NULL, updated_at = now(),
              error = 'Stopped: the connection owner no longer reaches the factory this link belongs to'
       FROM integrations i
       WHERE c.event = 'paper.push' AND c.direction = 'outbound' AND c.state IN ('pending', 'failed')
         AND i.id = c.integration_id AND i.site_id IS NOT NULL
         AND NOT (
           EXISTS (SELECT 1 FROM sites bound_site WHERE bound_site.id = i.site_id AND bound_site.active)
           AND EXISTS (SELECT 1 FROM users owner WHERE owner.id = i.owner_user_id AND owner.status = 'active'
             AND (EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = owner.id AND us.site_id = i.site_id)
               OR EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                          WHERE ur.user_id = owner.id AND r.all_sites))))`,
    );
    // Claim with a lease (see the outbound dispatcher): a manual run racing
    // the sweep must not write the same paper to NAV twice.
    const claimed = await this.pool.query(
      `UPDATE integration_calls SET next_attempt_at = now() + interval '10 minutes', updated_at = now()
        WHERE id IN (
          SELECT c.id FROM integration_calls c
          JOIN integrations i ON i.id = c.integration_id
          WHERE c.event = 'paper.push' AND c.direction = 'outbound' AND c.state IN ('pending', 'failed')
            AND i.enabled AND i.revoked_at IS NULL
            AND (c.next_attempt_at IS NULL OR c.next_attempt_at <= now())
          ORDER BY c.created_at LIMIT $1
          FOR UPDATE OF c SKIP LOCKED
        ) RETURNING id`,
      [limit],
    );
    const due = claimed.rows.length === 0 ? { rows: [] as Record<string, unknown>[] } : await this.pool.query(
      `SELECT c.id, c.attempt, c.document_id, c.request,
              m.id AS rule_id, m.integration_id, m.source_id, m.type_code, m.trigger_status_code, m.reference_field,
              m.target_entity_set, m.code_response_field, m.update_method, m.field_map,
              i.code, i.name_en, i.name_ar
       FROM integration_calls c
       JOIN integration_mappings m ON c.request->>'mappingId' ~ '^[0-9a-fA-F-]{36}$' AND m.id = (c.request->>'mappingId')::uuid
       JOIN integrations i ON i.id = c.integration_id
       WHERE c.id = ANY($1::uuid[])
       ORDER BY c.created_at`,
      [claimed.rows.map((r) => r.id as string)],
    );
    for (const row of due.rows) {
      const callId = row.id as string;
      const attempt = (row.attempt as number) ?? 1;
      const started = Date.now();
      try {
        const outcome = await this.attempt(row as unknown as RuleRow & { document_id: string; request: Record<string, unknown> }, callId);
        pass.sent += 1;
        if (outcome.codeWritten) pass.codes += 1;
        await this.pool.query(
          `UPDATE integration_calls SET state = 'delivered', attempt = $2, response_status = $3, response_body = $4, latency_ms = $5,
             error = $6, next_attempt_at = NULL, updated_at = now() WHERE id = $1`,
          [callId, attempt, outcome.status, outcome.body.slice(0, 4000), Date.now() - started, outcome.note],
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const giveUp = givesUpAfter(attempt);
        if (giveUp) pass.dead += 1;
        else pass.failed += 1;
        await this.pool.query(
          `UPDATE integration_calls SET state = $2, attempt = $3, error = $4, latency_ms = $5,
             next_attempt_at = CASE WHEN $2 = 'dead' THEN NULL ELSE now() + ($6 || ' seconds')::interval END,
             updated_at = now()
           WHERE id = $1`,
          [callId, giveUp ? 'dead' : 'failed', attempt + 1, message.slice(0, 2000), Date.now() - started, String(backoffSeconds(attempt))],
        );
      }
    }
    return pass;
  };
try { PaperPushService.prototype.dispatchDue = __proto_PaperPushService_dispatchDue; } catch { queueMicrotask(() => { PaperPushService.prototype.dispatchDue = __proto_PaperPushService_dispatchDue; }); }

const __proto_PaperPushService_queueDue: PaperPushService['queueDue'] = async function(this: PaperPushService, limit = 200) {
    const r = await this.pool.query(
      `INSERT INTO integration_calls (integration_id, direction, event, document_id, idempotency_key, request, state, next_attempt_at, actor_user_id, owner_user_id)
       SELECT m.integration_id, 'outbound', 'paper.push', d.id,
              'push:' || d.id || ':' || e.revision || ':' || e.code || ':' || m.id,
              jsonb_build_object('mappingId', m.id, 'documentId', d.id, 'status', e.code, 'revision', e.revision),
              'pending', now(), i.owner_user_id, i.owner_user_id
       FROM document_status_events e
       JOIN documents d ON d.id = e.document_id
       JOIN document_types t ON t.id = d.doc_type_id
       JOIN integration_mappings m
         ON m.target_kind = 'push_document' AND m.trigger_status_code = e.code
        -- The rule follows the type itself; the code is only the label it was written with, and
        -- the fallback for a rule written before the link existed.
        AND (m.doc_type_id = t.id OR (m.doc_type_id IS NULL AND m.type_code = t.code))
       JOIN integrations i ON i.id = m.integration_id AND i.enabled AND i.revoked_at IS NULL
       WHERE e.at >= m.created_at
         -- A factory-bound connection pushes only its own factory's papers, and a rule that
         -- names a factory pushes only that factory's papers. It is a personal link, so it
         -- pushes only while its owner is active and still reaches that factory: losing
         -- the factory stops the owner's credentials carrying its papers.
         AND (i.site_id IS NULL OR i.site_id = d.site_id)
         -- A personal (factory-bound) link pushes only its owner's own papers through the
         -- owner's sign-in; a company connection pushes the factory's papers as configured.
         AND (i.site_id IS NULL OR d.creator_id = i.owner_user_id)
         AND (m.site_id IS NULL OR m.site_id = d.site_id)
         AND (i.site_id IS NULL OR (
           EXISTS (SELECT 1 FROM sites bound_site WHERE bound_site.id = i.site_id AND bound_site.active)
           AND EXISTS (SELECT 1 FROM users owner WHERE owner.id = i.owner_user_id AND owner.status = 'active'
             AND (EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = owner.id AND us.site_id = i.site_id)
               OR EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                          WHERE ur.user_id = owner.id AND r.all_sites)))))
         AND NOT EXISTS (
           SELECT 1 FROM integration_calls c
           WHERE c.integration_id = m.integration_id
             AND c.idempotency_key = 'push:' || d.id || ':' || e.revision || ':' || e.code || ':' || m.id)
       ORDER BY e.at
       LIMIT $1
       ON CONFLICT DO NOTHING`,
      [Math.min(Math.max(limit, 1), 1000)],
    );
    return r.rowCount ?? 0;
  };
try { PaperPushService.prototype.queueDue = __proto_PaperPushService_queueDue; } catch { queueMicrotask(() => { PaperPushService.prototype.queueDue = __proto_PaperPushService_queueDue; }); }

export interface RuleRow {
  id: string;
  integration_id: string;
  source_id: string | null;
  type_code: string | null;
  trigger_status_code: string | null;
  reference_field: string | null;
  target_entity_set: string | null;
  code_response_field: string | null;
  update_method: 'PATCH' | 'MERGE' | 'PUT';
  field_map: Record<string, string>;
  code: string;
  name_en: string;
  name_ar: string;
}

export interface PushPass {
  queued: number;
  sent: number;
  failed: number;
  dead: number;
  codes: number;
}

export interface PaperContext {
  document: Record<string, unknown>;
  payload: Record<string, unknown>;
  reference: Record<string, string>;
}
