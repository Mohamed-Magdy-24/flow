import { createHash } from 'node:crypto';
import { assertFieldsEditable, automationBody, maySeeAmount, visibleFieldKeys } from '../domain/rules/fields.js';
import { backoffSeconds, givesUpAfter } from '../domain/integration-retry.js';
import { renderJsonTemplate, resolveOwnPath } from '../domain/json-template.js';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { hasSiteAccess, visibleSiteIds, type Principal } from '../domain/authorization.js';
import { mappingMatchesConnection, mayUseBoundConnection, paperMatchesConnection } from '../domain/factory-binding.js';
import { can } from '../domain/capabilities.js';
import { canOpenDocument } from './document-visibility.js';
import {
  CALL_STOPPED_BY_REVOKED_CONNECTION,
  CALL_STOPPED_BY_REVOKED_SHARE,
  IntegrationCore,
  type CallRecord,
} from './integration-core.js';

/**
 * Running connections: inbound webhooks and mappings, the outbound queue, dispatch with retry,
 * replay, and the call ledger. Configuring connections is IntegrationConnectionService; both
 * share IntegrationCore, and the HTTP attempt itself is the IntegrationTransport port.
 */
export class IntegrationDispatchService extends IntegrationCore {
  // ---------------------------------------------------------------- inbound

  /**
   * An inbound call. The token in the URL identifies the connection; the payload's idempotency field
   * means the same event twice never makes two papers. What the payload becomes is the mapping, so no
   * integration shape is written in the source.
   */
  async receiveWebhook(token: string, payload: unknown, headers: Record<string, string>): Promise<{ status: 'accepted' | 'duplicate'; callId: string }> {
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
    return this.applyMapping(map, body, '', integrationId, null);
  }

  private async applyMapping(map: Record<string, unknown>, body: Record<string, unknown>, tokenId: string, integrationId: string, callId: string | null = null): Promise<string | null> {
    // Defence for rows written before the binding existed: a bound connection's mapping
    // never raises or touches a paper of another factory.
    const boundRow = await this.pool.query('SELECT site_id, owner_user_id FROM integrations WHERE id = $1', [integrationId]);
    const boundSiteId = (boundRow.rows[0]?.site_id as string | null) ?? null;
    if (!mappingMatchesConnection(boundSiteId, (map.site_id as string | null) ?? null)) {
      throw invalid('This connection is bound to one factory; its mapping names another', { siteId: 'factory_mismatch' });
    }
    // On a bound connection a create mapping must name that factory exactly
    // (a null factory is not a wildcard), and papers are raised for the
    // link's owner, never for somebody else under the owner's credentials.
    if (boundSiteId && map.target_kind === 'create_document'
        && (map.site_id !== boundSiteId || map.created_by_user_id !== boundRow.rows[0]?.owner_user_id)) {
      throw invalid('A personal link raises papers only in its factory, for its owner', { siteId: 'factory_mismatch' });
    }
    const fieldMap = (map.field_map as Record<string, string>) ?? {};
    const mapped: Record<string, unknown> = {};
    for (const [from, to] of Object.entries(fieldMap)) {
      // A target written as payload.<field> fills one field of the paper's form, so an external record maps onto
      // the fields the document type defines instead of only onto the summary.
      if (to.startsWith('payload.') || to.startsWith('fields.')) {
        const prefix = to.startsWith('payload.') ? 'payload.' : 'fields.';
        const form = (mapped.payload as Record<string, unknown> | undefined) ?? {};
        form[to.slice(prefix.length)] = body[from];
        mapped.payload = form;
        mapped.fields = { ...((mapped.fields as Record<string, unknown> | undefined) ?? {}), [to.slice(prefix.length)]: body[from] };
        continue;
      }
      mapped[to] = body[from];
    }
    if (map.target_kind === 'create_document') {
      const type = await this.pool.query('SELECT id, workflow_id FROM document_types t WHERE t.code = $1', [map.type_code as string]);
      if (type.rowCount === 0) throw invalid('The mapped document type does not exist', { typeCode: 'unknown' });
      // The account the mapping raises papers for must be able to see that factory: an outside system
      // does not get to put a paper somewhere its owner could never open it.
      const acting = await this.users.loadPrincipal(this.pool, map.created_by_user_id as string);
      if (!acting) throw invalid('The account this mapping raises papers for cannot act', { createdByUserId: 'inactive' });
      if (!hasSiteAccess(acting, map.site_id as string)) {
        throw invalid('The account this mapping raises papers for cannot see that factory', { siteId: 'not_visible' });
      }
      // A personal link is self-service configuration, so it cannot raise a
      // paper type its owner was never granted on the access screen.
      if (boundSiteId && !can(acting, 'admin.integrations')) {
        const grant = await this.pool.query(
          'SELECT 1 FROM user_type_grants WHERE user_id = $1 AND doc_type_id = $2',
          [map.created_by_user_id, type.rows[0].id],
        );
        if (!grant.rows.length) throw invalid('The account this mapping raises papers for is not granted that document type', { typeCode: 'not_granted' });
      }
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
          mapped.currency === undefined ? this.installationCurrency : String(mapped.currency),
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
    if (!map.created_by_user_id) throw invalid('A field update needs the account it acts as', { createdByUserId: 'required' });
    // The paper must be one the account behind the mapping could open. An outside system does not get to
    // reach a paper that person could not read themselves, in their own factory or any other.
    const acting = await this.users.loadPrincipal(this.pool, map.created_by_user_id as string);
    const paper = await this.docs.get(this.pool, id);
    if (!acting || !paper || !(await canOpenDocument(this.pool, this.docs, acting, paper))) throw notFound('Document not found');
    if (boundSiteId && paper.siteId !== boundSiteId) throw notFound('Document not found');
    const type = await this.docs.findTypeById(this.pool, paper.docTypeId);
    const isDraft = paper.status === 'DRAFT';
    const schema = (type?.formSchema ?? {}) as { fields?: { key?: string; reference?: boolean }[] };
    const row = { payload: paper.payload };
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
          siteId: paper.siteId as string,
          departmentId: (paper.departmentId as string | null) ?? null,
          documentTypeId: paper.docTypeId as string,
          paperId: id,
          paper: {
            id,
            siteId: paper.siteId as string,
            departmentId: (paper.departmentId as string | null) ?? null,
            documentTypeId: paper.docTypeId as string,
            status: paper.status as string,
            creatorId: paper.creatorId as string,
            amount: paper.amount === null || paper.amount === undefined ? null : Number(paper.amount),
            stepNo: (paper.currentStep as number | null) ?? null,
          },
        },
        Object.keys(fields),
      );
    }
    // A reference field is held beside the paper, never inside it: the code a system writes onto a paper
    // that has already been decided must not change the payload an approver read.
    const written = Object.keys(fields).filter((k) => referenceFields.has(k));
    if (written.length > 0) {
      if (!this.references) throw invalid('This installation has no reference writer, so a code cannot be written', { referenceField: 'no_writer' });
      for (const key of written) {
        await this.references.write({
          documentId: id,
          fieldKey: key,
          value: String(fields[key] ?? ''),
          integrationId,
          callId,
        });
      }
    }
    const payloadFields = Object.fromEntries(Object.entries(fields).filter(([k]) => !referenceFields.has(k)));
    if (Object.keys(payloadFields).length === 0) return id;
    const before = (row.payload ?? {}) as Record<string, unknown>;
    const next = { ...before, ...payloadFields };
    await this.pool.query('UPDATE documents SET payload = $2, updated_at = now() WHERE id = $1', [id, JSON.stringify(next)]);
    for (const key of Object.keys(payloadFields)) {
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
   * Queues an outbound call for an event, through the connections the acting person may use: their own
   * first, and the ones shared with them. A person with no connection sends nothing, which is the
   * honest outcome of not having connected an account. Every queued call names the person who used it
   * and the person whose connection carried it.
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
   * Send one paper through one of this account's connections: its own, or one shared with it. The paper
   * travels on that person's credentials, and the call says whose they were.
   */
  async send(
    p: Principal,
    integrationId: string,
    paper: { id: string; number?: string | null; typeId?: string | null; status?: string | null; siteId?: string | null; amount?: string | null; currency?: string | null; summary?: string | null },
  ): Promise<{ queued: number }> {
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
  }

  /**
   * One pass of the outbound dispatcher. Calls waiting on a revoked connection or a revoked share are
   * stopped first, with the reason written on them; every other due call is attempted once. A success is
   * delivered; a failure is retried with backoff and, after the last attempt, kept as dead with the real
   * error so it can be replayed.
   */
  async dispatchDue(limit = 20): Promise<{ sent: number; failed: number; dead: number; stopped: number }> {
    const stoppedConnection = await this.pool.query(
      `WITH stopped AS (
         UPDATE integration_calls c SET state = 'dead', error = $1, next_attempt_at = NULL, updated_at = now()
         FROM integrations i
         WHERE c.integration_id = i.id AND i.revoked_at IS NOT NULL AND c.direction = 'outbound' AND c.state IN ('pending', 'failed')
         RETURNING c.id
       ) SELECT count(*)::int AS n FROM stopped`,
      [CALL_STOPPED_BY_REVOKED_CONNECTION],
    );
    const stoppedShare = await this.pool.query(
      `WITH stopped AS (
         UPDATE integration_calls c SET state = 'dead', error = $1, next_attempt_at = NULL, updated_at = now()
         FROM integration_shares s
         WHERE c.share_id = s.id AND s.revoked_at IS NOT NULL AND c.direction = 'outbound' AND c.state IN ('pending', 'failed')
         RETURNING c.id
       ) SELECT count(*)::int AS n FROM stopped`,
      [CALL_STOPPED_BY_REVOKED_SHARE],
    );
    // Queued calls on a personal link die here if the owner lost the
    // factory by any path (role removal, deactivation, suspension), not
    // only by factory assignment, or if the paper is another factory's.
    const stoppedBound = await this.pool.query(
      `WITH stopped AS (
         UPDATE integration_calls c SET state = 'dead', error = $1, next_attempt_at = NULL, updated_at = now()
         FROM integrations i
         WHERE c.integration_id = i.id AND i.site_id IS NOT NULL
           AND c.direction = 'outbound' AND c.state IN ('pending', 'failed')
           AND (NOT EXISTS (SELECT 1 FROM sites s WHERE s.id = i.site_id AND s.active)
             OR NOT EXISTS (SELECT 1 FROM users owner WHERE owner.id = i.owner_user_id AND owner.status = 'active'
                  AND (EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = owner.id AND us.site_id = i.site_id)
                    OR EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                                WHERE ur.user_id = owner.id AND r.all_sites)))
             OR EXISTS (SELECT 1 FROM documents d WHERE d.id = c.document_id AND d.site_id <> i.site_id))
         RETURNING c.id
       ) SELECT count(*)::int AS n FROM stopped`,
      ['Stopped: the connection owner no longer reaches the factory this link belongs to'],
    );
    // Claim before sending: pushing next_attempt_at out is the lease, taken
    // atomically with SKIP LOCKED, so a manual run racing the sweep (or a
    // second replica) cannot send the same call twice. A crash mid-send
    // leaves the call due again when the lease lapses, never lost.
    const claimed = await this.pool.query(
      `UPDATE integration_calls SET next_attempt_at = now() + interval '10 minutes', updated_at = now()
        WHERE id IN (
          SELECT c.id FROM integration_calls c
          JOIN integrations i ON i.id = c.integration_id
          WHERE c.direction = 'outbound' AND c.state IN ('pending', 'failed') AND c.endpoint_id IS NOT NULL
            AND i.enabled AND i.revoked_at IS NULL
            AND (c.next_attempt_at IS NULL OR c.next_attempt_at <= now())
          ORDER BY c.created_at LIMIT $1
          FOR UPDATE OF c SKIP LOCKED
        ) RETURNING id`,
      [limit],
    );
    const due = claimed.rows.length === 0 ? { rows: [] as Record<string, unknown>[] } : await this.pool.query(
      `SELECT c.id, c.attempt, c.request, c.event, c.integration_id, e.url, e.method, e.headers, e.timeout_ms, e.secret_cipher
       FROM integration_calls c
       LEFT JOIN integration_endpoints e ON e.id = c.endpoint_id
       WHERE c.id = ANY($1::uuid[])
       ORDER BY c.created_at`,
      [claimed.rows.map((r) => r.id as string)],
    );
    let sent = 0;
    let failed = 0;
    let dead = 0;
    for (const row of due.rows) {
      const attempt = (row.attempt as number) ?? 1;
      const result = row.url
        ? await this.transport.attempt({
            url: row.url as string,
            method: (row.method as string) ?? 'POST',
            headers: (row.headers as Record<string, string>) ?? {},
            timeoutMs: (row.timeout_ms as number) ?? 10_000,
            secretCipher: (row.secret_cipher as string | null) ?? null,
            body: row.request ?? {},
          })
        : { ok: false, status: null, text: '', latencyMs: 0, error: 'No URL configured for this endpoint' };
      if (result.ok) {
        sent += 1;
        await this.pool.query(
          `UPDATE integration_calls SET state = 'delivered', attempt = $2, response_status = $3, response_body = $4, latency_ms = $5, error = NULL, next_attempt_at = NULL, updated_at = now() WHERE id = $1`,
          [row.id, attempt, result.status, result.text.slice(0, 4000), result.latencyMs],
        );
        await this.recordHealth(row.integration_id as string, true, null);
      } else {
        const nextAttempt = attempt + 1;
        const giveUp = givesUpAfter(attempt);
        if (giveUp) dead += 1;
        else failed += 1;
        await this.pool.query(
          `UPDATE integration_calls SET state = $2, attempt = $3, error = $4, latency_ms = $5,
             next_attempt_at = CASE WHEN $2 = 'dead' THEN NULL ELSE now() + ($6 || ' seconds')::interval END,
             updated_at = now()
           WHERE id = $1`,
          [row.id, giveUp ? 'dead' : 'failed', nextAttempt, (result.error ?? 'unknown').slice(0, 2000), result.latencyMs, String(backoffSeconds(attempt))],
        );
        await this.recordHealth(row.integration_id as string, false, result.error);
      }
    }
    return { sent, failed, dead, stopped: (stoppedConnection.rows[0].n as number) + (stoppedShare.rows[0].n as number) + (stoppedBound.rows[0].n as number) };
  }

  /** Puts a dead call back in the queue, keeping its history and its payload. Only its connection's owner. */
  async replay(p: Principal, callId: string): Promise<void> {
    const r = await this.pool.query(`SELECT id, direction, state, document_id, integration_id, owner_user_id FROM integration_calls WHERE id = $1`, [callId]);
    if (r.rowCount === 0) throw notFound('Call not found');
    if (r.rows[0].direction !== 'outbound') throw invalid('Only an outbound call can be replayed', { direction: 'inbound' });
    // Replaying a delivered call would send the same paper twice; a pending
    // one is already queued. Only a stopped call goes back in the queue.
    if (!['dead', 'failed'].includes(r.rows[0].state as string)) {
      throw conflict('Only a stopped call can be replayed', { state: r.rows[0].state as string });
    }
    const connection = r.rows[0].integration_id ? await this.loadConnection(r.rows[0].integration_id as string) : null;
    if (connection && connection.owner_user_id !== p.id) throw forbidden('Only the person whose connection carried this call can replay it');
    if (connection?.revoked_at) throw conflict('This connection is revoked', { reason: connection.revoked_reason ?? 'revoked' });
    if (connection?.site_id) {
      if (!mayUseBoundConnection(p, connection.site_id)) throw forbidden('This connection belongs to a factory outside your access');
      this.requireOwnAccountRight(p, connection.site_id);
      if (r.rows[0].document_id) {
        const paper = await this.pool.query('SELECT site_id FROM documents WHERE id = $1', [r.rows[0].document_id]);
        if (!paperMatchesConnection(connection.site_id, (paper.rows[0]?.site_id as string | null) ?? null)) {
          throw invalid('This connection is bound to one factory and cannot send a paper of another factory', { siteId: 'factory_mismatch' });
        }
      }
    }
    await this.pool.query(`UPDATE integration_calls SET state = 'pending', attempt = 1, next_attempt_at = now(), error = NULL, updated_at = now() WHERE id = $1`, [callId]);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'integration_call', entityId: callId, action: 'replay', before: null, after: { state: 'pending' } });
  }

  // ---------------------------------------------------------------- the log

  /**
   * The log of uses. The owner sees every call their connection carried, with the payload and who used
   * it. A person shared with sees their own uses. An administrator sees the line an auditor asks for —
   * who used it, whose connection it was, for what, and how it ended — but not the payload, and not a
   * free-text error that could carry a paper's data.
   */
  async calls(p: Principal, filter: { direction?: string; state?: string; integrationId?: string; documentId?: string; limit?: number }): Promise<CallRecord[]> {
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
  }
}

/**
 * Fills {{a.b}} placeholders from the values, leaving a placeholder that has no value as an empty
 * string. The template is parsed before any value is read, so a value carrying quotes or braces
 * stays inside its own field instead of adding fields to the body; prototype-chain path segments
 * (`__proto__`, `constructor`, `prototype`) read as missing.
 */
export function renderTemplate(template: string, values: Record<string, unknown>): Record<string, unknown> {
  return renderJsonTemplate(template, (path) => resolveOwnPath(values, path), { dropMissingExact: false });
}
