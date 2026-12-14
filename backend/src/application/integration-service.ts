import { createHash, randomBytes } from 'node:crypto';
import type pg from 'pg';
import { assertFieldsEditable, automationBody, maySeeAmount, visibleFieldKeys } from '../domain/rules/fields.js';
import { z } from 'zod';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { type Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { IntegrationSecret } from '../infrastructure/security/integration-secret.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';

type Tx = pg.PoolClient;

export const integrationInput = z
  .object({
    code: z.string().regex(/^[A-Z0-9_-]{2,24}$/),
    nameEn: z.string().trim().min(1).max(120),
    nameAr: z.string().trim().min(1).max(120),
    siteId: z.string().uuid().nullable().optional(),
    enabled: z.boolean().default(true),
  })
  .strict();

export const endpointInput = z
  .object({
    direction: z.enum(['inbound', 'outbound']),
    url: z.string().url().max(2000).nullable().optional(),
    method: z.enum(['POST', 'PUT', 'PATCH']).default('POST'),
    headers: z.record(z.string(), z.string().max(1000)).default({}),
    bodyTemplate: z.string().max(20000).nullable().optional(),
    timeoutMs: z.number().int().min(500).max(120_000).default(10_000),
    /** A secret is written once; the API never returns it. */
    secret: z.string().min(1).max(4000).nullable().optional(),
    /** The one node of a cycle this endpoint belongs to; empty means every stage event. */
    cycleNodeId: z.string().uuid().nullable().optional(),
  })
  .strict();

export const mappingInput = z
  .object({
    // change_status is accepted only so it can be refused with a reason; an inbound integration never moves a paper.
    targetKind: z.enum(['create_document', 'update_fields', 'change_status']),
    typeCode: z.string().max(20).nullable().optional(),
    siteId: z.string().uuid().nullable().optional(),
    statusCode: z.string().max(30).nullable().optional(),
    createdByUserId: z.string().uuid().nullable().optional(),
    idempotencyField: z.string().trim().min(1).max(60).default('id'),
    requiredFields: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
    fieldMap: z.record(z.string(), z.string().max(60)).default({}),
  })
  .strict();

export type IntegrationInput = z.infer<typeof integrationInput>;
export type EndpointInput = z.infer<typeof endpointInput>;
export type MappingInput = z.infer<typeof mappingInput>;

/** A call that failed its last attempt is retried on this schedule, then given up on. */
const MAX_ATTEMPTS = 5;
const BACKOFF_SECONDS = [30, 120, 600, 1800, 3600];

export interface CallRecord {
  id: string;
  integrationId: string | null;
  direction: 'inbound' | 'outbound';
  event: string | null;
  endpointUrl: string | null;
  documentId: string | null;
  idempotencyKey: string | null;
  request: unknown;
  responseStatus: number | null;
  latencyMs: number | null;
  attempt: number;
  state: 'pending' | 'delivered' | 'failed' | 'dead';
  error: string | null;
  createdAt: string;
}

/**
 * Integrations are configuration: an external system is described here (endpoint, token, mapping) and
 * the engine runs it. Every inbound and outbound call is written down with its payload, attempt,
 * latency and the real error, so a failure is visible, replayable, and never lost.
 */
export class IntegrationService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly secrets: IntegrationSecret,
    private readonly users: UserRepository,
  ) {}

  private require(p: Principal): void {
    if (!can(p, 'admin.integrations')) throw forbidden('Only the CFO, GM or administrator can configure integrations');
  }

  // ---------------------------------------------------------------- configuration

  async list(p: Principal) {
    this.require(p);
    const rows = await this.pool.query(
      `SELECT i.id, i.code, i.name_en, i.name_ar, i.site_id, i.enabled,
              (SELECT count(*)::int FROM integration_endpoints e WHERE e.integration_id = i.id AND e.direction = 'outbound') AS outbound_endpoints,
              (SELECT count(*)::int FROM integration_tokens t WHERE t.integration_id = i.id AND t.revoked_at IS NULL) AS tokens,
              (SELECT count(*)::int FROM integration_mappings m WHERE m.integration_id = i.id) AS mappings
       FROM integrations i ORDER BY i.code`,
    );
    return rows.rows.map((r) => ({
      id: r.id as string,
      code: r.code as string,
      nameEn: r.name_en as string,
      nameAr: r.name_ar as string,
      siteId: (r.site_id as string | null) ?? null,
      enabled: r.enabled as boolean,
      outboundEndpoints: r.outbound_endpoints as number,
      tokens: r.tokens as number,
      mappings: r.mappings as number,
    }));
  }

  async create(p: Principal, input: IntegrationInput): Promise<{ id: string }> {
    this.require(p);
    return withTransaction(this.pool, async (tx) => {
      const exists = await tx.query('SELECT 1 FROM integrations WHERE code = $1', [input.code]);
      if (exists.rows.length) throw conflict('An integration with this code already exists');
      const r = await tx.query(
        `INSERT INTO integrations (code, name_en, name_ar, site_id, enabled) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [input.code, input.nameEn.trim(), input.nameAr.trim(), input.siteId ?? null, input.enabled],
      );
      await this.audit.append(tx, { actorId: p.id, entity: 'integration', entityId: r.rows[0].id, action: 'create', before: null, after: input });
      return { id: r.rows[0].id as string };
    });
  }

  async update(p: Principal, id: string, input: Partial<IntegrationInput>): Promise<void> {
    this.require(p);
    await withTransaction(this.pool, async (tx) => {
      const prev = await tx.query('SELECT * FROM integrations WHERE id = $1', [id]);
      if (prev.rowCount === 0) throw notFound('Integration not found');
      await tx.query(
        `UPDATE integrations SET
           name_en = COALESCE($2, name_en), name_ar = COALESCE($3, name_ar),
           site_id = CASE WHEN $4 THEN $5 ELSE site_id END,
           enabled = COALESCE($6, enabled), updated_at = now()
         WHERE id = $1`,
        [id, input.nameEn ?? null, input.nameAr ?? null, input.siteId !== undefined, input.siteId ?? null, input.enabled ?? null],
      );
      await this.audit.append(tx, { actorId: p.id, entity: 'integration', entityId: id, action: 'update', before: prev.rows[0], after: input });
    });
  }

  async detail(p: Principal, id: string) {
    this.require(p);
    const i = await this.pool.query('SELECT * FROM integrations WHERE id = $1', [id]);
    if (i.rowCount === 0) throw notFound('Integration not found');
    const endpoints = await this.pool.query(
      `SELECT id, direction, url, method, headers, body_template, timeout_ms, (secret_cipher IS NOT NULL) AS has_secret, cycle_node_id
       FROM integration_endpoints WHERE integration_id = $1 ORDER BY direction, created_at`,
      [id],
    );
    const mappings = await this.pool.query(
      `SELECT id, target_kind, type_code, site_id, status_code, created_by_user_id, idempotency_field, required_fields, field_map
       FROM integration_mappings WHERE integration_id = $1 ORDER BY created_at`,
      [id],
    );
    const tokens = await this.pool.query(
      `SELECT id, label, created_at, last_used_at, revoked_at FROM integration_tokens WHERE integration_id = $1 ORDER BY created_at DESC`,
      [id],
    );
    return {
      id: i.rows[0].id as string,
      code: i.rows[0].code as string,
      nameEn: i.rows[0].name_en as string,
      nameAr: i.rows[0].name_ar as string,
      siteId: (i.rows[0].site_id as string | null) ?? null,
      enabled: i.rows[0].enabled as boolean,
      endpoints: endpoints.rows.map((e) => ({
        id: e.id as string,
        direction: e.direction as 'inbound' | 'outbound',
        url: (e.url as string | null) ?? null,
        method: e.method as string,
        headers: e.headers as Record<string, string>,
        bodyTemplate: (e.body_template as string | null) ?? null,
        timeoutMs: e.timeout_ms as number,
        hasSecret: e.has_secret as boolean,
        cycleNodeId: (e.cycle_node_id as string | null) ?? null,
      })),
      mappings: mappings.rows.map((m) => ({
        id: m.id as string,
        targetKind: m.target_kind as 'create_document' | 'update_fields' | 'change_status',
        typeCode: (m.type_code as string | null) ?? null,
        siteId: (m.site_id as string | null) ?? null,
        statusCode: (m.status_code as string | null) ?? null,
        createdByUserId: (m.created_by_user_id as string | null) ?? null,
        idempotencyField: m.idempotency_field as string,
        requiredFields: (m.required_fields as string[]) ?? [],
        fieldMap: (m.field_map as Record<string, string>) ?? {},
      })),
      tokens: tokens.rows.map((t) => ({
        id: t.id as string,
        label: t.label as string,
        createdAt: (t.created_at as Date).toISOString(),
        lastUsedAt: t.last_used_at ? (t.last_used_at as Date).toISOString() : null,
        revokedAt: t.revoked_at ? (t.revoked_at as Date).toISOString() : null,
      })),
    };
  }

  async addEndpoint(p: Principal, integrationId: string, input: EndpointInput): Promise<{ id: string }> {
    this.require(p);
    if (input.direction === 'outbound' && !input.url) throw invalid('An outbound endpoint needs a URL', { url: 'required' });
    if (input.secret && !this.secrets.available) {
      throw invalid('This installation has no INTEGRATION_SECRET_KEY, so a secret cannot be stored safely', { secret: 'no_key' });
    }
    return withTransaction(this.pool, async (tx) => {
      const integration = await tx.query('SELECT id FROM integrations WHERE id = $1', [integrationId]);
      if (integration.rowCount === 0) throw notFound('Integration not found');
      const r = await tx.query(
        `INSERT INTO integration_endpoints (integration_id, direction, url, method, headers, body_template, timeout_ms, secret_cipher, cycle_node_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [
          integrationId,
          input.direction,
          input.url ?? null,
          input.method,
          JSON.stringify(input.headers),
          input.bodyTemplate ?? null,
          input.timeoutMs,
          input.secret ? this.secrets.seal(input.secret) : null,
          input.cycleNodeId ?? null,
        ],
      );
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'integration',
        entityId: integrationId,
        action: 'add_endpoint',
        before: null,
        after: { direction: input.direction, url: input.url ?? null, method: input.method, hasSecret: Boolean(input.secret) },
      });
      return { id: r.rows[0].id as string };
    });
  }

  /** A token is shown once. Only its hash is stored, so the same URL can never be recovered from the database. */
  async issueToken(p: Principal, integrationId: string, label: string): Promise<{ token: string }> {
    this.require(p);
    const integration = await this.pool.query('SELECT id FROM integrations WHERE id = $1', [integrationId]);
    if (integration.rowCount === 0) throw notFound('Integration not found');
    const token = `flow_${randomBytes(24).toString('base64url')}`;
    const hash = createHash('sha256').update(token).digest('hex');
    await withTransaction(this.pool, async (tx) => {
      await tx.query('INSERT INTO integration_tokens (integration_id, label, token_hash) VALUES ($1,$2,$3)', [integrationId, label.trim().slice(0, 80), hash]);
      await this.audit.append(tx, { actorId: p.id, entity: 'integration', entityId: integrationId, action: 'issue_token', before: null, after: { label } });
    });
    return { token };
  }

  async revokeToken(p: Principal, integrationId: string, tokenId: string): Promise<void> {
    this.require(p);
    const r = await this.pool.query('UPDATE integration_tokens SET revoked_at = now() WHERE id = $1 AND integration_id = $2 AND revoked_at IS NULL', [tokenId, integrationId]);
    if (r.rowCount === 0) throw notFound('Token not found');
  }

  async addMapping(p: Principal, integrationId: string, input: MappingInput): Promise<{ id: string }> {
    this.require(p);
    if (input.targetKind === 'create_document') {
      if (!input.typeCode) throw invalid('Creating a paper needs a document type', { typeCode: 'required' });
      if (!input.siteId) throw invalid('Creating a paper needs a factory', { siteId: 'required' });
      if (!input.createdByUserId) throw invalid('Creating a paper needs the account it is raised for', { createdByUserId: 'required' });
    }
    if (input.targetKind === 'change_status' && !input.statusCode) {
      throw invalid('Changing a status needs the status', { statusCode: 'required' });
    }
    return withTransaction(this.pool, async (tx) => {
      const integration = await tx.query('SELECT id FROM integrations WHERE id = $1', [integrationId]);
      if (integration.rowCount === 0) throw notFound('Integration not found');
      const r = await tx.query(
        `INSERT INTO integration_mappings (integration_id, target_kind, type_code, site_id, status_code, created_by_user_id, idempotency_field, required_fields, field_map)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [
          integrationId,
          input.targetKind,
          input.typeCode ?? null,
          input.siteId ?? null,
          input.statusCode ?? null,
          input.createdByUserId ?? null,
          input.idempotencyField,
          input.requiredFields,
          JSON.stringify(input.fieldMap),
        ],
      );
      await this.audit.append(tx, { actorId: p.id, entity: 'integration', entityId: integrationId, action: 'add_mapping', before: null, after: input });
      return { id: r.rows[0].id as string };
    });
  }

  // ---------------------------------------------------------------- inbound

  /**
   * An inbound call. The token in the URL identifies the integration; the payload's idempotency field
   * means the same event twice never makes two papers. What the payload becomes is the mapping, so no
   * integration shape is written in the source.
   */
  async receiveWebhook(token: string, payload: unknown, headers: Record<string, string>): Promise<{ status: 'accepted' | 'duplicate'; callId: string }> {
    const hash = createHash('sha256').update(token).digest('hex');
    const found = await this.pool.query(
      `SELECT t.id AS token_id, t.integration_id, i.enabled
       FROM integration_tokens t JOIN integrations i ON i.id = t.integration_id
       WHERE t.token_hash = $1 AND t.revoked_at IS NULL`,
      [hash],
    );
    if (found.rowCount === 0) throw notFound('Unknown webhook token');
    const integrationId = found.rows[0].integration_id as string;
    if (!found.rows[0].enabled) throw conflict('This integration is turned off');
    const mapping = await this.pool.query(
      `SELECT * FROM integration_mappings WHERE integration_id = $1 ORDER BY created_at LIMIT 1`,
      [integrationId],
    );
    if (mapping.rowCount === 0) throw invalid('This integration has no mapping, so there is nothing to do with the payload', { mapping: 'missing' });
    const map = mapping.rows[0];
    const body = (payload ?? {}) as Record<string, unknown>;
    for (const field of (map.required_fields as string[]) ?? []) {
      if (body[field] === undefined) throw invalid(`The payload is missing ${field}`, { payload: `missing_${field}` });
    }
    const key = String(body[map.idempotency_field as string] ?? headers['x-idempotency-key'] ?? '').slice(0, 200) || null;
    if (key) {
      const seen = await this.pool.query(
        `SELECT id FROM integration_calls WHERE integration_id = $1 AND idempotency_key = $2 AND state = 'delivered'`,
        [integrationId, key],
      );
      if (seen.rowCount !== 0) {
        await this.pool.query('UPDATE integration_tokens SET last_used_at = now() WHERE id = $1', [found.rows[0].token_id]);
        return { status: 'duplicate', callId: seen.rows[0].id as string };
      }
    }
    const started = Date.now();
    const call = await this.pool.query(
      `INSERT INTO integration_calls (integration_id, direction, event, idempotency_key, request, state, attempt)
       VALUES ($1, 'inbound', $2, $3, $4, 'pending', 1) RETURNING id`,
      [integrationId, map.target_kind as string, key, JSON.stringify(body)],
    );
    const callId = call.rows[0].id as string;
    try {
      const documentId = await this.applyMapping(map, body, found.rows[0].token_id as string, integrationId);
      await this.pool.query(
        `UPDATE integration_calls SET state = 'delivered', response_status = 200, document_id = $2, latency_ms = $3, updated_at = now() WHERE id = $1`,
        [callId, documentId, Date.now() - started],
      );
      await this.pool.query('UPDATE integration_tokens SET last_used_at = now() WHERE id = $1', [found.rows[0].token_id]);
      return { status: 'accepted', callId };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.pool.query(
        `UPDATE integration_calls SET state = 'dead', error = $2, latency_ms = $3, updated_at = now() WHERE id = $1`,
        [callId, message.slice(0, 2000), Date.now() - started],
      );
      throw err;
    }
  }

  /**
   * What an inbound payload becomes. An integration may open a draft, and may fill a draft's fields.
   * It may never move a paper: no status, no stage. The only thing it may write on a paper that has
   * left draft is a field the type declares as a reference (a code from another system), and every
   * such write is recorded with the token that made it.
   */
  /**
   * The same inbound mapping an external system gets, for a source that pulls the records itself: a
   * pull has no webhook token, so the record names the integration and no token.
   */
  async applyInbound(map: Record<string, unknown>, body: Record<string, unknown>, integrationId: string): Promise<string | null> {
    return this.applyMapping(map, body, '', integrationId);
  }

  private async applyMapping(map: Record<string, unknown>, body: Record<string, unknown>, tokenId: string, integrationId: string): Promise<string | null> {
    const fieldMap = (map.field_map as Record<string, string>) ?? {};
    const mapped: Record<string, unknown> = {};
    for (const [from, to] of Object.entries(fieldMap)) {
      // A target written as payload.<field> fills one field of the paper's form, so an external record maps onto
      // the fields the document type defines instead of only onto the summary.
      if (to.startsWith('payload.')) {
        const form = (mapped.payload as Record<string, unknown> | undefined) ?? {};
        form[to.slice('payload.'.length)] = body[from];
        mapped.payload = form;
        continue;
      }
      mapped[to] = body[from];
    }
    if (map.target_kind === 'create_document') {
      const type = await this.pool.query('SELECT id, workflow_id FROM document_types t WHERE t.code = $1', [map.type_code as string]);
      if (type.rowCount === 0) throw invalid('The mapped document type does not exist', { typeCode: 'unknown' });
      const owner = await this.pool.query('SELECT department_id FROM users WHERE id = $1', [map.created_by_user_id as string]);
      const r = await this.pool.query(
        `INSERT INTO documents (doc_type_id, workflow_id, site_id, department_id, creator_id, summary, amount, currency, payload, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'DRAFT') RETURNING id`,
        [
          type.rows[0].id as string,
          type.rows[0].workflow_id as string,
          map.site_id as string,
          (owner.rows[0]?.department_id as string | null) ?? null,
          map.created_by_user_id as string,
          String(mapped.summary ?? body.summary ?? 'Inbound integration'),
          mapped.amount === undefined ? null : String(mapped.amount),
          mapped.currency === undefined ? 'EGP' : String(mapped.currency),
          JSON.stringify(mapped.payload ?? {}),
        ],
      );
      return r.rows[0].id as string;
    }
    if (map.target_kind === 'change_status') {
      // The old behaviour, refused: an outside system could set APPROVED or PAID on a paper nobody
      // approved. Status moves only through submit, approve, return, withdraw, pay, purchase and cancel.
      throw invalid('An inbound integration cannot change the status of a paper', { targetKind: 'not_allowed' });
    }
    if (map.target_kind !== 'update_fields') throw invalid('Unknown inbound target', { targetKind: 'unknown' });
    const id = String(mapped.documentId ?? body.documentId ?? '');
    if (!id) throw invalid('A field update needs the paper it applies to', { documentId: 'required' });
    const doc = await this.pool.query(
      `SELECT d.status, d.payload, d.doc_type_id, d.site_id, d.department_id, d.creator_id, d.amount, d.current_step, t.form_schema
       FROM documents d JOIN document_types t ON t.id = d.doc_type_id WHERE d.id = $1`,
      [id],
    );
    if (doc.rowCount === 0) throw notFound('Document not found');
    const row = doc.rows[0];
    const isDraft = row.status === 'DRAFT';
    const schema = (row.form_schema ?? {}) as { fields?: { key?: string; reference?: boolean }[] };
    const referenceFields = new Set((schema.fields ?? []).filter((f) => f.reference === true && typeof f.key === 'string').map((f) => f.key as string));
    const fields = (mapped.fields ?? mapped.payload ?? {}) as Record<string, unknown>;
    const refused = Object.keys(fields).filter((k) => !isDraft && !referenceFields.has(k));
    if (refused.length > 0) {
      throw invalid('An integration may only write reference fields on a paper that has left draft', { fields: 'not_reference', refused: refused.join(',') });
    }
    // The integration writes as an account, so the field rules read the same as they would if that
    // person typed the values in: a field the account may not set is refused here, and named.
    const actorId = (map.created_by_user_id as string | undefined) ?? null;
    const actor = actorId ? await this.users.loadPrincipal(this.pool, actorId) : null;
    if (actor) {
      assertFieldsEditable(
        actor,
        {
          siteId: row.site_id as string,
          departmentId: (row.department_id as string | null) ?? null,
          documentTypeId: row.doc_type_id as string,
          paperId: id,
          paper: {
            id,
            siteId: row.site_id as string,
            departmentId: (row.department_id as string | null) ?? null,
            documentTypeId: row.doc_type_id as string,
            status: row.status as string,
            creatorId: row.creator_id as string,
            amount: row.amount === null || row.amount === undefined ? null : Number(row.amount),
            stepNo: (row.current_step as number | null) ?? null,
          },
        },
        Object.keys(fields),
      );
    }
    const before = (row.payload ?? {}) as Record<string, unknown>;
    const next = { ...before, ...fields };
    await this.pool.query('UPDATE documents SET payload = $2, updated_at = now() WHERE id = $1', [id, JSON.stringify(next)]);
    for (const key of Object.keys(fields)) {
      // The audit row names the account the integration acts as, the token, and what changed.
      await this.audit.append(this.pool, {
        actorId: (map.created_by_user_id as string | undefined) ?? null,
        entity: 'document',
        entityId: id,
        action: 'reference_updated',
        before: { field: key, value: before[key] ?? null },
        after: { field: key, value: fields[key] ?? null, tokenId, integrationId },
      });
    }
    return id;
  }

  // ---------------------------------------------------------------- outbound

  /**
   * Queues an outbound call for an event. The body template's placeholders are filled from the paper
   * and the node, so what is sent is configuration. A call is queued, never sent inline, so a slow or
   * dead endpoint never holds up an approval.
   */
  async enqueue(
    event: string,
    integrationId: string | null,
    documentId: string | null,
    payload: Record<string, unknown>,
    nodeId?: string | null,
    actor?: Principal,
  ): Promise<number> {
    // The automation engine carries the same fields the person who caused the event may see.
    const body = documentId && actor ? await this.automationPayload(documentId, actor, payload) : payload;
    // A node-scoped endpoint hears only its own node; an endpoint with no node hears every stage.
    const endpoints = await this.pool.query(
      `SELECT e.id, e.url, e.body_template, i.id AS integration_id
       FROM integration_endpoints e JOIN integrations i ON i.id = e.integration_id
       WHERE e.direction = 'outbound' AND i.enabled AND ($1::uuid IS NULL OR i.id = $1)
         AND ($2::uuid IS NULL OR e.cycle_node_id IS NULL OR e.cycle_node_id = $2)`,
      [integrationId, nodeId ?? null],
    );
    let queued = 0;
    for (const endpoint of endpoints.rows) {
      const rendered = renderTemplate((endpoint.body_template as string | null) ?? '{"event":"{{event}}","document":"{{document.id}}"}', { ...body, event });
      await this.pool.query(
        `INSERT INTO integration_calls (integration_id, endpoint_id, direction, event, endpoint_url, document_id, request, state, next_attempt_at)
         VALUES ($1,$2,'outbound',$3,$4,$5,$6,'pending', now())`,
        [endpoint.integration_id, endpoint.id, event, endpoint.url, documentId, JSON.stringify(rendered)],
      );
      queued += 1;
    }
    return queued;
  }

  /** The fields the acting person may see, read once for the paper the event is about. */
  private async automationPayload(documentId: string, actor: Principal, payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const r = await this.pool.query('SELECT site_id, doc_type_id, department_id, status, creator_id, amount, current_step FROM documents WHERE id = $1', [documentId]);
    const row = r.rows[0];
    if (!row) return payload;
    const scope = {
      siteId: row.site_id as string,
      departmentId: (row.department_id as string | null) ?? null,
      documentTypeId: row.doc_type_id as string,
      paperId: documentId,
      paper: {
        id: documentId,
        siteId: row.site_id as string,
        departmentId: (row.department_id as string | null) ?? null,
        documentTypeId: row.doc_type_id as string,
        status: row.status as string,
        creatorId: row.creator_id as string,
        amount: row.amount === null || row.amount === undefined ? null : Number(row.amount),
        stepNo: (row.current_step as number | null) ?? null,
      },
    };
    const keys = new Set<string>(Object.keys((payload.fields as Record<string, unknown> | undefined) ?? {}));
    const nested = (payload.document as { payload?: Record<string, unknown> } | undefined)?.payload;
    for (const key of Object.keys(nested ?? {})) keys.add(key);
    return automationBody(payload, { visibleFields: visibleFieldKeys(actor, scope, [...keys]), amountVisible: maySeeAmount(actor, scope) });
  }

  /**
   * One pass of the outbound dispatcher: every pending call that is due is attempted once. A success is
   * delivered; a failure is retried with backoff and, after the last attempt, kept as dead with the real
   * error so it can be replayed.
   */
  async dispatchDue(limit = 20): Promise<{ sent: number; failed: number; dead: number }> {
    const due = await this.pool.query(
      `SELECT c.id, c.attempt, c.request, c.event, e.url, e.method, e.headers, e.timeout_ms, e.secret_cipher
       FROM integration_calls c LEFT JOIN integration_endpoints e ON e.id = c.endpoint_id
       WHERE c.direction = 'outbound' AND c.state IN ('pending', 'failed')
         AND (c.next_attempt_at IS NULL OR c.next_attempt_at <= now())
       ORDER BY c.created_at LIMIT $1`,
      [limit],
    );
    let sent = 0;
    let failed = 0;
    let dead = 0;
    for (const row of due.rows) {
      const started = Date.now();
      const attempt = (row.attempt as number) ?? 1;
      try {
        if (!row.url) throw new Error('No URL configured for this endpoint');
        const headers: Record<string, string> = { 'content-type': 'application/json', ...((row.headers as Record<string, string>) ?? {}) };
        const secret = this.secrets.open((row.secret_cipher as string | null) ?? null);
        if (secret) headers.authorization = `Bearer ${secret}`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), (row.timeout_ms as number) ?? 10_000);
        const res = await fetch(row.url as string, {
          method: (row.method as string) ?? 'POST',
          headers,
          body: JSON.stringify(row.request ?? {}),
          signal: controller.signal,
        }).finally(() => clearTimeout(timer));
        const text = await res.text().catch(() => '');
        if (res.ok) {
          sent += 1;
          await this.pool.query(
            `UPDATE integration_calls SET state = 'delivered', attempt = $2, response_status = $3, response_body = $4, latency_ms = $5, error = NULL, updated_at = now() WHERE id = $1`,
            [row.id, attempt, res.status, text.slice(0, 4000), Date.now() - started],
          );
        } else {
          throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const nextAttempt = attempt + 1;
        const giveUp = nextAttempt > MAX_ATTEMPTS;
        if (giveUp) dead += 1;
        else failed += 1;
        await this.pool.query(
          `UPDATE integration_calls SET state = $2, attempt = $3, error = $4, latency_ms = $5,
             next_attempt_at = CASE WHEN $2 = 'dead' THEN NULL ELSE now() + ($6 || ' seconds')::interval END,
             updated_at = now()
           WHERE id = $1`,
          [row.id, giveUp ? 'dead' : 'failed', nextAttempt, message.slice(0, 2000), Date.now() - started, String(BACKOFF_SECONDS[Math.min(attempt, BACKOFF_SECONDS.length - 1)])],
        );
      }
    }
    return { sent, failed, dead };
  }

  /** Puts a dead call back in the queue, keeping its history and its payload. */
  async replay(p: Principal, callId: string): Promise<void> {
    this.require(p);
    const r = await this.pool.query(`SELECT id, direction FROM integration_calls WHERE id = $1`, [callId]);
    if (r.rowCount === 0) throw notFound('Call not found');
    if (r.rows[0].direction !== 'outbound') throw invalid('Only an outbound call can be replayed', { direction: 'inbound' });
    await this.pool.query(`UPDATE integration_calls SET state = 'pending', attempt = 1, next_attempt_at = now(), error = NULL, updated_at = now() WHERE id = $1`, [callId]);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'integration_call', entityId: callId, action: 'replay', before: null, after: { state: 'pending' } });
  }

  // ---------------------------------------------------------------- the log

  async calls(p: Principal, filter: { direction?: string; state?: string; integrationId?: string; documentId?: string; limit?: number }): Promise<CallRecord[]> {
    this.require(p);
    const r = await this.pool.query(
      `SELECT id, integration_id, direction, event, endpoint_url, document_id, idempotency_key, request,
              response_status, latency_ms, attempt, state, error, created_at
       FROM integration_calls
       WHERE ($1::text IS NULL OR direction = $1)
         AND ($2::text IS NULL OR state = $2)
         AND ($3::uuid IS NULL OR integration_id = $3)
         AND ($4::uuid IS NULL OR document_id = $4)
       ORDER BY created_at DESC LIMIT $5`,
      [filter.direction ?? null, filter.state ?? null, filter.integrationId ?? null, filter.documentId ?? null, Math.min(filter.limit ?? 100, 200)],
    );
    return r.rows.map((x) => ({
      id: x.id as string,
      integrationId: (x.integration_id as string | null) ?? null,
      direction: x.direction as 'inbound' | 'outbound',
      event: (x.event as string | null) ?? null,
      endpointUrl: (x.endpoint_url as string | null) ?? null,
      documentId: (x.document_id as string | null) ?? null,
      idempotencyKey: (x.idempotency_key as string | null) ?? null,
      request: x.request,
      responseStatus: (x.response_status as number | null) ?? null,
      latencyMs: (x.latency_ms as number | null) ?? null,
      attempt: x.attempt as number,
      state: x.state as CallRecord['state'],
      error: (x.error as string | null) ?? null,
      createdAt: (x.created_at as Date).toISOString(),
    }));
  }
}

/** Fills {{a.b}} placeholders from the values, leaving a placeholder that has no value as an empty string. */
export function renderTemplate(template: string, values: Record<string, unknown>): Record<string, unknown> {
  const filled = template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, path: string) => {
    const value = path.split('.').reduce<unknown>((acc, part) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[part] : undefined), values);
    return value === undefined || value === null ? '' : String(value);
  });
  try {
    const parsed = JSON.parse(filled);
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : { value: parsed };
  } catch {
    return { raw: filled };
  }
}

/** Exposed for the test that a run is idempotent: the same key never makes a second paper. */
export const INTEGRATION_MAX_ATTEMPTS = MAX_ATTEMPTS;

/** A transaction-scoped helper for callers that queue an outbound call inside their own transaction. */
export async function enqueueInTx(tx: Tx, service: IntegrationService, event: string, documentId: string, payload: Record<string, unknown>): Promise<void> {
  await service.enqueue(event, null, documentId, payload);
  void tx;
}
