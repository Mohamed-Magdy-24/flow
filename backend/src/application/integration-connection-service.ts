import { createHash, randomBytes } from 'node:crypto';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import { hasSiteAccess, type Principal } from '../domain/authorization.js';
import { boundConnectionUsableBy, isPersonalLink, mappingMatchesConnection, shareMatchesConnection } from '../domain/factory-binding.js';
import { formSchemaDef } from '../domain/form-schema.js';
import { findReferenceField } from '../domain/reference-fields.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import {
  CALL_STOPPED_BY_REVOKED_SHARE,
  IntegrationCore,
  REVOKE_REASONS,
  revokeConnectionInTx,
  type ConnectionSummary,
  type EndpointInput,
  type IntegrationInput,
  type MappingInput,
  type RevokeReason,
  type ShareInput,
  type ShareRecord,
} from './integration-core.js';

/**
 * Configuring connections: creating and describing them, their endpoints, tokens and mappings,
 * sharing them, testing them, and stopping them. Running their calls is
 * IntegrationDispatchService; both share IntegrationCore.
 */
export class IntegrationConnectionService extends IntegrationCore {
  /** The connections a paper can be sent through: they have an outbound address. */
  async sendable(p: Principal): Promise<ConnectionSummary[]> {
    const rows = await this.usable(p);
    return rows.filter((c) => c.sendableEndpoints > 0);
  }

  /**
   * What the screens need to decide whether to show anything at all: whether this account may connect
   * its own, and how many connections it can use right now. No connection and no right to make one
   * means the screens stay away entirely.
   */
  async summaryFor(p: Principal): Promise<{ canConnect: boolean; usable: number; sendable: number; sealingAvailable: boolean }> {
    const rows = await this.usable(p);
    return {
      canConnect: can(p, 'admin.integrations') || can(p, 'integrations.ownAccount'),
      usable: rows.length,
      sendable: rows.filter((c) => c.sendableEndpoints > 0).length,
      // False when the installation has no key to seal a secret with, so the screen can say so before
      // the person types one instead of refusing the save afterwards.
      sealingAvailable: this.secrets.available,
    };
  }

  // ---------------------------------------------------------------- configuration

  async list(p: Principal): Promise<ConnectionSummary[]> {
    const admin = can(p, 'admin.integrations');
    const rows = await this.selectConnections(p, admin);
    // A personal link is invisible to everybody but its owner (an administrator
    // sees metadata only, to stop a compromised account); a legacy share on
    // one does not even list it.
    return rows.filter((r) => admin || !isPersonalLink(r.site_id) || r.owner_user_id === p.id).map((r) => this.summary(r, p));
  }

  /** A connection is created by a person for themselves; the secret that follows is theirs. */
  async create(p: Principal, input: IntegrationInput): Promise<{ id: string }> {
    this.requireConnector(p, input.siteId);
    if (input.siteId) await this.assertBindableSite(p, input.siteId);
    return withTransaction(this.pool, async (tx) => {
      // The same code twice is only a clash for the same person: two accountants may both call theirs ETA.
      const exists = await tx.query('SELECT 1 FROM integrations WHERE code = $1 AND owner_user_id = $2 AND revoked_at IS NULL', [input.code, p.id]);
      if (exists.rows.length) throw conflict('You already have a connection with this code');
      const r = await tx.query(
        `INSERT INTO integrations (code, name_en, name_ar, site_id, enabled, owner_user_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [input.code, input.nameEn.trim(), input.nameAr.trim(), input.siteId ?? null, input.enabled, p.id],
      );
      await this.audit.append(tx, { actorId: p.id, entity: 'integration', entityId: r.rows[0].id, action: 'connect', before: null, after: { ...input, ownerUserId: p.id } });
      return { id: r.rows[0].id as string };
    });
  }

  async update(p: Principal, id: string, input: Partial<IntegrationInput>): Promise<void> {
    const row = await this.loadConnection(id);
    this.assertOwner(p, row);
    this.assertLive(row);
    if (input.siteId) await this.assertBindableSite(p, input.siteId);
    if (input.siteId !== undefined && input.siteId !== row.site_id) {
      // Turning a personal link into a company connection (unbinding) or
      // moving it to another factory is not a way around the personal rules:
      // unbinding is an administrator's act, rebinding needs the own-account
      // right in the new factory, and a connection with live shares cannot
      // become personal while other people travel on it.
      if (input.siteId === null && !this.isIntegrationAdmin(p)) {
        throw forbidden('A personal link cannot be unbound; stop it and link the other factory instead');
      }
      if (input.siteId) this.requireOwnAccountRight(p, input.siteId);
      if (input.siteId && !row.site_id) {
        const shared = await this.pool.query(
          'SELECT 1 FROM integration_shares WHERE integration_id = $1 AND revoked_at IS NULL LIMIT 1', [id]);
        if (shared.rows.length) throw conflict('This connection is shared with other people; revoke its shares before binding it to a factory as a personal link');
      }
    }
    if (input.siteId && input.siteId !== row.site_id) {
      // Rebinding a portfolio link must not strand shares or mappings written for the old
      // factory: they are revoked or removed first, so nothing silently crosses factories.
      const stranded = await this.pool.query(
        `SELECT
           (SELECT count(*)::int FROM integration_shares WHERE integration_id = $1 AND revoked_at IS NULL
              AND subject_kind = 'site' AND subject_site_id IS DISTINCT FROM $2::uuid) AS shares,
           (SELECT count(*)::int FROM integration_mappings WHERE integration_id = $1
              AND site_id IS NOT NULL AND site_id IS DISTINCT FROM $2::uuid) AS mappings`,
        [id, input.siteId ?? null],
      );
      if ((stranded.rows[0].shares as number) > 0 || (stranded.rows[0].mappings as number) > 0) {
        throw conflict('This connection still has shares or mappings for its current factory; revoke or remove them before binding it to another factory', { siteId: 'stranded' });
      }
    }
    await withTransaction(this.pool, async (tx) => {
      const prev = await tx.query('SELECT * FROM integrations WHERE id = $1', [id]);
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

  /** Binding a connection to a factory: the factory must be live and in the owner's own reach. */
  private async assertBindableSite(p: Principal, siteId: string): Promise<void> {
    const site = await this.pool.query('SELECT 1 FROM sites WHERE id = $1 AND active', [siteId]);
    if (!site.rows.length) throw invalid('That factory does not exist', { siteId: 'unknown' });
    if (!hasSiteAccess(p, siteId)) throw forbidden('You cannot bind a connection to a factory outside your access');
  }

  /**
   * One connection in full. The owner sees its endpoints, its tokens and the people it is shared with.
   * Anybody else — including an administrator — gets what says a connection exists, whose it is and
   * whether it is healthy, and nothing that could be used to read data through it.
   */
  async detail(p: Principal, id: string) {
    const row = await this.loadConnection(id);
    const mine = row.owner_user_id === p.id;
    const shared = isPersonalLink(row.site_id) ? null : await this.sharedWith(p, id);
    if (!mine && !shared && !can(p, 'admin.integrations')) throw notFound('Connection not found');
    const base = this.summary(row, p);
    if (!mine) {
      return {
        ...base,
        // Who shared it with me, in words, so a person never wonders whose credentials just ran.
        sharedWithMe: base.sharedWithMe ?? shared,
        endpoints: [],
        mappings: [],
        tokens: [],
        shares: [],
        full: false as const,
      };
    }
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
      ...base,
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
      shares: await this.shareRecords(id),
      full: true as const,
    };
  }

  async addEndpoint(p: Principal, integrationId: string, input: EndpointInput): Promise<{ id: string }> {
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
    if (input.direction === 'outbound' && !input.url) throw invalid('An outbound endpoint needs a URL', { url: 'required' });
    if (input.secret && !this.secrets.available) {
      throw invalid('This installation has no INTEGRATION_SECRET_KEY, so a secret cannot be stored safely', { secret: 'no_key' });
    }
    return withTransaction(this.pool, async (tx) => {
      const r = await tx.query(
        `INSERT INTO integration_endpoints (integration_id, direction, url, method, headers, body_template, timeout_ms, secret_cipher, cycle_node_id, owner_user_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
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
          p.id,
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
  }

  async revokeToken(p: Principal, integrationId: string, tokenId: string): Promise<void> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    const r = await this.pool.query('UPDATE integration_tokens SET revoked_at = now() WHERE id = $1 AND integration_id = $2 AND revoked_at IS NULL', [tokenId, integrationId]);
    if (r.rowCount === 0) throw notFound('Token not found');
  }

  async addMapping(p: Principal, integrationId: string, input: MappingInput): Promise<{ id: string }> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    this.assertLive(row);
    if (input.targetKind === 'create_document') {
      if (!input.typeCode) throw invalid('Creating a paper needs a document type', { typeCode: 'required' });
      if (!input.siteId) throw invalid('Creating a paper needs a factory', { siteId: 'required' });
      if (!input.createdByUserId) throw invalid('Creating a paper needs the account it is raised for', { createdByUserId: 'required' });
    }
    if (input.targetKind === 'change_status' && !input.statusCode) {
      throw invalid('Changing a status needs the status', { statusCode: 'required' });
    }
    if (!mappingMatchesConnection(row.site_id, input.siteId)) {
      throw invalid('This connection is bound to one factory; a mapping on it cannot name another factory', { siteId: 'factory_mismatch' });
    }
    if (isPersonalLink(row.site_id) && !this.isIntegrationAdmin(p)) {
      // A personal link works both ways for its owner, and only its owner: pulling their own
      // records into papers of that factory, raised for them, and pushing their own papers of
      // that factory back through their own Navision/ERP sign-in, with the answer's code
      // written onto the paper. The link is by user, not by paper type: the type only says
      // which of the owner's papers travel. Status changes stay company automation.
      const ownPull = input.targetKind === 'create_document';
      const ownPush = input.targetKind === 'push_document';
      if ((!ownPull && !ownPush) || input.siteId !== row.site_id || input.createdByUserId !== p.id) {
        throw forbidden('A personal link may only pull your own records into papers of its factory, raised for you, or push your own papers of that factory back through your own sign-in');
      }
      this.requireOwnAccountRight(p, row.site_id);
      // Self-service configuration cannot raise a type the access screen
      // never granted this account.
      const grant = await this.pool.query(
        `SELECT 1 FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id
          WHERE g.user_id = $1 AND t.code = $2 AND t.enabled`,
        [p.id, input.typeCode],
      );
      if (!grant.rows.length) throw invalid('That document type is not granted to your account', { typeCode: 'not_granted' });
    }
    if (input.targetKind === 'push_document') await this.assertPushRule(integrationId, input);
    return withTransaction(this.pool, async (tx) => {
      // The same payload turned into the same thing twice is a second mapping nobody reads: the webhook
      // takes the first. Refusing it keeps the count on the card honest.
      const twin = await tx.query(
        `SELECT 1 FROM integration_mappings
         WHERE integration_id = $1 AND target_kind = $2
           AND ($3::text IS NULL OR type_code = $3) AND ($4::uuid IS NULL OR site_id = $4)
           AND ($5::text IS NULL OR status_code = $5)
           AND ($6::text IS NULL OR trigger_status_code = $6)
           AND ($7::text IS NULL OR reference_field = $7)`,
        [integrationId, input.targetKind, input.typeCode ?? null, input.siteId ?? null, input.statusCode ?? null, input.triggerStatusCode ?? null, input.referenceField ?? null],
      );
      if (twin.rows.length) throw conflict('This connection already turns that payload into that');
      // The mapping links to the type itself; the code is kept as its label. A rule written
      // against a code therefore follows that type, never whichever type later carries the code.
      const linkedType = input.typeCode
        ? (await tx.query('SELECT id FROM document_types WHERE code = $1', [input.typeCode])).rows[0]
        : undefined;
      const r = await tx.query(
        `INSERT INTO integration_mappings (integration_id, target_kind, type_code, doc_type_id, site_id, status_code, created_by_user_id,
                                           idempotency_field, required_fields, field_map, source_id, trigger_status_code,
                                           reference_field, target_entity_set, code_response_field, update_method)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id`,
        [
          integrationId,
          input.targetKind,
          input.typeCode ?? null,
          (linkedType?.id as string | undefined) ?? null,
          input.siteId ?? null,
          input.statusCode ?? null,
          input.createdByUserId ?? null,
          input.idempotencyField,
          input.requiredFields,
          JSON.stringify(input.fieldMap),
          input.sourceId ?? null,
          input.triggerStatusCode ?? null,
          input.referenceField ?? null,
          input.targetEntitySet ?? null,
          input.codeResponseField ?? null,
          input.updateMethod,
        ],
      );
      await this.audit.append(tx, { actorId: p.id, entity: 'integration', entityId: integrationId, action: 'add_mapping', before: null, after: input });
      return { id: r.rows[0].id as string };
    });
  }

  /**
   * What a push rule must name before it is accepted: a status the type really has, a field the type really
   * declares as a reference field, and a source that belongs to this connection. A rule that pointed at a
   * form field would write a code into something an approver decided on.
   */
  protected async assertPushRule(integrationId: string, input: MappingInput): Promise<void> {
    if (!input.typeCode) throw invalid('A push needs the document type it sends', { typeCode: 'required' });
    if (!input.triggerStatusCode) throw invalid('A push needs the status that sends the paper', { triggerStatusCode: 'required' });
    if (!input.referenceField) throw invalid('A push needs the reference field its code is written to', { referenceField: 'required' });
    if (!input.targetEntitySet) throw invalid('A push needs the record set it writes to', { targetEntitySet: 'required' });
    if (Object.keys(input.fieldMap).length === 0) throw invalid('A push needs the fields it sends', { fieldMap: 'required' });
    if (!input.sourceId) throw invalid('A push needs the external source it writes to', { sourceId: 'required' });
    const source = await this.pool.query('SELECT 1 FROM integration_sources WHERE id = $1 AND integration_id = $2', [input.sourceId, integrationId]);
    if (source.rowCount === 0) throw notFound('Source not found on this connection');
    const type = await this.pool.query('SELECT id, form_schema FROM document_types WHERE code = $1', [input.typeCode]);
    const row = type.rows[0];
    if (!row) throw invalid('That document type does not exist', { typeCode: 'unknown' });
    const status = await this.pool.query('SELECT 1 FROM document_type_statuses WHERE doc_type_id = $1 AND code = $2', [row.id, input.triggerStatusCode]);
    if (status.rowCount === 0) throw invalid('That status does not belong to this document type', { triggerStatusCode: 'unknown' });
    if (!findReferenceField(formSchemaDef.parse(row.form_schema), input.referenceField)) {
      throw invalid('That field is not declared as a reference field on this document type', { referenceField: 'not_reference' });
    }
  }

  /** Takes a mapping away. The owner's, and audited, because it decides what an incoming payload becomes. */
  async deleteMapping(p: Principal, integrationId: string, mappingId: string): Promise<void> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    await withTransaction(this.pool, async (tx) => {
      const gone = await tx.query('DELETE FROM integration_mappings WHERE id = $1 AND integration_id = $2 RETURNING target_kind, type_code, site_id', [mappingId, integrationId]);
      if (gone.rowCount === 0) throw notFound('Mapping not found');
      await this.audit.append(tx, { actorId: p.id, entity: 'integration', entityId: integrationId, action: 'remove_mapping', before: gone.rows[0], after: null });
    });
  }

  /** Who this connection is shared with. Only its owner reads the list. */
  async shares(p: Principal, integrationId: string): Promise<ShareRecord[]> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    return this.shareRecords(integrationId);
  }

  /**
   * Share a connection with one person, one role, or one factory. Only its owner shares it, and a share
   * is a row with an end: revoking it stops the next use, not just the next sign-in.
   */
  async share(p: Principal, integrationId: string, input: ShareInput): Promise<{ id: string }> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    this.assertLive(row);
    if (input.subjectKind === 'user' && !input.userId) throw invalid('Sharing with a person needs the person', { userId: 'required' });
    if (input.subjectKind === 'role' && !input.role) throw invalid('Sharing with a role needs the role', { role: 'required' });
    if (input.subjectKind === 'site' && !input.siteId) throw invalid('Sharing with a factory needs the factory', { siteId: 'required' });
    if (input.subjectKind === 'role') {
      const role = await this.roles.byCode(this.pool, input.role!);
      if (!role || !role.active) throw invalid('That is not a role this installation knows', { role: 'unknown' });
    }
    if (input.subjectKind === 'user' && input.userId === p.id) throw invalid('This connection is already yours', { userId: 'self' });
    if (input.subjectKind === 'user') {
      const u = await this.pool.query(`SELECT 1 FROM users WHERE id = $1 AND status = 'active'`, [input.userId]);
      if (!u.rows.length) throw invalid('That account is not active', { userId: 'unknown' });
    }
    if (input.subjectKind === 'site') {
      const site = await this.pool.query('SELECT 1 FROM sites WHERE id = $1 AND active', [input.siteId]);
      if (!site.rows.length) throw invalid('That factory does not exist', { siteId: 'unknown' });
    }
    if (!shareMatchesConnection(row.site_id)) {
      throw invalid('A personal link cannot be shared: the credentials are your own external account, so each person links theirs to the factory they reach', { siteId: 'personal_link' });
    }
    return withTransaction(this.pool, async (tx) => {
      const existing = await tx.query(
        `SELECT id FROM integration_shares
         WHERE integration_id = $1 AND subject_kind = $2 AND revoked_at IS NULL
           AND ($3::uuid IS NULL OR subject_user_id = $3) AND ($4::text IS NULL OR subject_role = $4)
           AND ($5::uuid IS NULL OR subject_site_id = $5)`,
        [integrationId, input.subjectKind, input.userId ?? null, input.role ?? null, input.siteId ?? null],
      );
      if (existing.rows.length) throw conflict('This connection is already shared with them', { share: 'duplicate' });
      const r = await tx.query(
        `INSERT INTO integration_shares (integration_id, subject_kind, subject_user_id, subject_role, subject_site_id, shared_by_user_id, note)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [integrationId, input.subjectKind, input.userId ?? null, input.role ?? null, input.siteId ?? null, p.id, input.note ?? null],
      );
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'integration',
        entityId: integrationId,
        action: 'share',
        before: null,
        after: { subjectKind: input.subjectKind, userId: input.userId ?? null, role: input.role ?? null, siteId: input.siteId ?? null },
      });
      return { id: r.rows[0].id as string };
    });
  }

  /**
   * Take a share back. The person it was shared with loses the connection on their next request, and a
   * call already waiting through that share is stopped where it stands, with the reason on it.
   */
  async revokeShare(p: Principal, integrationId: string, shareId: string): Promise<{ stopped: number }> {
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
  }

  // ---------------------------------------------------------------- health and stopping

  /** One probe of an outbound endpoint, using the owner's own sealed secret. Never returns the secret. */
  async test(p: Principal, integrationId: string): Promise<{ ok: boolean; status: number | null; latencyMs: number; error: string | null }> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    this.assertLive(row);
    if (!boundConnectionUsableBy(p, row.owner_user_id, row.site_id)) {
      throw forbidden('This connection belongs to a factory outside your access');
    }
    if (row.site_id) this.requireOwnAccountRight(p, row.site_id);
    const endpoint = await this.pool.query(
      `SELECT id, url, method, headers, timeout_ms, secret_cipher FROM integration_endpoints
       WHERE integration_id = $1 AND direction = 'outbound' AND url IS NOT NULL ORDER BY created_at LIMIT 1`,
      [integrationId],
    );
    const ep = endpoint.rows[0];
    if (!ep) throw invalid('This connection has no outbound address to test', { endpoint: 'missing' });
    const body = { event: 'connection.test', connection: row.code, at: new Date().toISOString() };
    const result = await this.transport.attempt({
      url: ep.url as string,
      method: (ep.method as string) ?? 'POST',
      headers: (ep.headers as Record<string, string>) ?? {},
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
  }

  /**
   * Stop a connection. The owner may stop their own; an administrator may stop anybody's, which is how
   * a connection behind a compromised account is cut off. Its tokens stop, its waiting calls are kept as
   * dead letters that name the reason, and every paper it produced stays exactly where it is.
   */
  async revoke(p: Principal, integrationId: string, reason?: RevokeReason): Promise<{ stopped: number }> {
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
  }
}
