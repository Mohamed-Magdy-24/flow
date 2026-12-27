import { conflict, forbidden, invalid, notFound } from '../../shared/errors.js';
import { can } from '../../domain/capabilities.js';
import { type Principal } from '../../domain/authorization.js';
import { isPersonalLink, mappingMatchesConnection } from '../../domain/factory-binding.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { type MappingInput } from '../integration-core.js';
import { IntegrationConnectionService } from './part_0.js';

const __proto_IntegrationConnectionService_addMapping: IntegrationConnectionService['addMapping'] = async function(this: IntegrationConnectionService, p: Principal, integrationId: string, input: MappingInput) {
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
  };
try { IntegrationConnectionService.prototype.addMapping = __proto_IntegrationConnectionService_addMapping; } catch { queueMicrotask(() => { IntegrationConnectionService.prototype.addMapping = __proto_IntegrationConnectionService_addMapping; }); }

const __proto_IntegrationConnectionService_detail: IntegrationConnectionService['detail'] = async function(this: IntegrationConnectionService, p: Principal, id: string) {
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
  };
try { IntegrationConnectionService.prototype.detail = __proto_IntegrationConnectionService_detail; } catch { queueMicrotask(() => { IntegrationConnectionService.prototype.detail = __proto_IntegrationConnectionService_detail; }); }
