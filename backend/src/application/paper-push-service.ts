import type pg from 'pg';
import { valueAt } from '../domain/odata-records.js';
import { backoffSeconds, givesUpAfter } from '../domain/integration-retry.js';
import { findReferenceField } from '../domain/reference-fields.js';
import { formSchemaDef } from '../domain/form-schema.js';
import type { ODataSourceService } from './odata-source-service.js';
import type { ReferenceService } from './reference-service.js';

/** One rule: a paper of a type reaching a status is written to a record set, and the answer's code comes back. */
interface RuleRow {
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

/** What a paper looks like to a field map: its own values, its form values, and the codes it already carries. */
interface PaperContext {
  document: Record<string, unknown>;
  payload: Record<string, unknown>;
  reference: Record<string, string>;
}

/**
 * Pushing a paper to the system of record, and bringing its code back.
 *
 * The rule is configuration: which type, which status the person chose, which record set, which fields, and
 * where the answer keeps the code. The queue is derived from the statuses papers actually reached, so a rule
 * never sends history, and one paper, revision, status and rule is queued once however often the sweep runs.
 * A failed push is retried on the schedule every outbound call uses, then kept as a dead letter with the real
 * reason and can be replayed from the log.
 */
export class PaperPushService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly sources: ODataSourceService,
    private readonly references: ReferenceService,
  ) {}

  /**
   * Queues a push for every paper that reached the status a rule names since the rule was written. Runs on
   * the outbound sweep; calling it twice queues nothing twice.
   */
  async queueDue(limit = 200): Promise<number> {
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
  }

  /** One attempt for each push that is due: sent, retried, or given up on with the reason kept. */
  async dispatchDue(limit = 20): Promise<PushPass> {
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
  }

  /** One push: build the record from the paper, send it, and write the answer's code back onto the paper. */
  private async attempt(
    row: RuleRow & { document_id: string; request: Record<string, unknown> },
    callId: string,
  ): Promise<{ status: number; body: string; codeWritten: boolean; note: string | null }> {
    if (!row.source_id) throw new Error('The rule has no external source to write to');
    if (!row.target_entity_set) throw new Error('The rule has no record set to write to');
    const document = await this.loadPaper(row.document_id);
    if (!document) throw new Error('The paper this push belongs to no longer exists');
    const schema = formSchemaDef.parse(document.formSchema);
    const fieldKey = row.reference_field ?? '';
    const referenceField = fieldKey ? findReferenceField(schema, fieldKey) : null;
    if (fieldKey && !referenceField) throw new Error(`The document type no longer declares ${fieldKey} as a reference field`);

    const values = this.valuesFor(row.field_map, document.context);
    const existing = await this.references.byField(row.document_id);
    const carried = fieldKey ? existing.get(fieldKey)?.value : undefined;
    const answer = carried
      ? await this.sources.updateRecord(row.integration_id, row.source_id, row.target_entity_set, carried, row.update_method, values)
      : await this.sources.createRecord(row.integration_id, row.source_id, row.target_entity_set, values);
    if (!answer.ok) throw new Error(answer.failure ?? `The system of record answered ${answer.status}`);

    const code = row.code_response_field ? this.codeFrom(answer.body, row.code_response_field) : null;
    if (!code) return { status: answer.status, body: answer.body, codeWritten: false, note: null };
    if (!fieldKey) {
      return { status: answer.status, body: answer.body, codeWritten: false, note: 'The answer carried a code but the rule names no reference field to keep it in' };
    }
    const outcome = await this.references.write({
      documentId: row.document_id,
      fieldKey,
      value: code,
      integrationId: row.integration_id,
      callId,
    });
    return { status: answer.status, body: answer.body, codeWritten: outcome === 'written', note: outcome === 'unchanged' ? 'The paper already carried this code' : null };
  }

  /** The record to send: each Flow value the map names, under the field name the other system uses. */
  private valuesFor(fieldMap: Record<string, string>, context: PaperContext): Record<string, unknown> {
    const values: Record<string, unknown> = {};
    for (const [from, to] of Object.entries(fieldMap)) {
      const value = valueAt(context, from);
      if (value !== undefined && value !== null) values[to] = value;
    }
    if (Object.keys(values).length === 0) throw new Error('The field map sends nothing: no value it names is on this paper');
    return values;
  }

  /** The code the answer carries, at the path the rule configures. */
  private codeFrom(body: string, path: string): string | null {
    if (body.trim().length === 0) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch {
      return null;
    }
    const value = valueAt(parsed, path);
    if (value === null || value === undefined) return null;
    const text = typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
    return text.length > 0 && text.length <= 200 ? text : null;
  }

  private async loadPaper(documentId: string): Promise<{ formSchema: unknown; context: PaperContext } | null> {
    const r = await this.pool.query(
      `SELECT d.id, d.number, d.summary, d.amount, d.currency, d.status, d.current_step, d.revision, d.payload, d.created_at,
              d.submitted_at, t.code AS type_code, t.form_schema, s.code AS site_code
       FROM documents d JOIN document_types t ON t.id = d.doc_type_id JOIN sites s ON s.id = d.site_id
       WHERE d.id = $1`,
      [documentId],
    );
    const row = r.rows[0];
    if (!row) return null;
    const reference: Record<string, string> = {};
    for (const [key, value] of await this.references.byField(documentId)) reference[key] = value.value;
    return {
      formSchema: row.form_schema,
      context: {
        document: {
          id: row.id,
          number: row.number,
          typeCode: row.type_code,
          siteCode: row.site_code,
          summary: row.summary,
          amount: row.amount === null ? null : String(row.amount),
          currency: row.currency,
          status: row.status,
          createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
          submittedAt: row.submitted_at instanceof Date ? row.submitted_at.toISOString() : row.submitted_at,
        },
        payload: (row.payload as Record<string, unknown>) ?? {},
        reference,
      },
    };
  }

  /** The rules one connection carries, for the screen that configures it. */
  async rules(integrationId: string): Promise<RuleRow[]> {
    const r = await this.pool.query(
      `SELECT m.id, m.integration_id, m.source_id, m.type_code, m.trigger_status_code, m.reference_field,
              m.target_entity_set, m.code_response_field, m.update_method, m.field_map,
              i.code, i.name_en, i.name_ar
       FROM integration_mappings m JOIN integrations i ON i.id = m.integration_id
       WHERE m.integration_id = $1 AND m.target_kind = 'push_document' ORDER BY m.created_at`,
      [integrationId],
    );
    return r.rows as unknown as RuleRow[];
  }

  /** The pushes a paper has, newest first: what was sent, when, and what came back. */
  async history(documentId: string): Promise<{ id: string; state: string; attempt: number; status: number | null; error: string | null; createdAt: string }[]> {
    const r = await this.pool.query(
      `SELECT id, state, attempt, response_status, error, created_at FROM integration_calls
       WHERE document_id = $1 AND event = 'paper.push' ORDER BY created_at DESC LIMIT 20`,
      [documentId],
    );
    return r.rows.map((x) => ({
      id: x.id as string,
      state: x.state as string,
      attempt: x.attempt as number,
      status: (x.response_status as number | null) ?? null,
      error: (x.error as string | null) ?? null,
      createdAt: (x.created_at as Date).toISOString(),
    }));
  }
}
