import { conflict, forbidden, invalid } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { boundConnectionUsableBy, isPersonalLink, shareMatchesConnection } from '../../domain/factory-binding.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { type EndpointInput, type IntegrationInput, type ShareInput } from '../integration-core.js';
import { IntegrationConnectionService } from './integration-connection-service.js';
import { headerWriteError, sealHeadersForStorage } from '../../domain/sealed-headers.js';

export const __IntegrationConnectionService_update: IntegrationConnectionService['update'] = async function(this: IntegrationConnectionService, p: Principal, id: string, input: Partial<IntegrationInput>) {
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
  };

export const __IntegrationConnectionService_share: IntegrationConnectionService['share'] = async function(this: IntegrationConnectionService, p: Principal, integrationId: string, input: ShareInput) {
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
  };

export const __IntegrationConnectionService_addEndpoint: IntegrationConnectionService['addEndpoint'] = async function(this: IntegrationConnectionService, p: Principal, integrationId: string, input: EndpointInput) {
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
    // Headers are write-only credential material (migration 122): the map
    // is sealed whole, only masked names are stored beside the cipher,
    // and a masked value echoed back is refused, never stored literally.
    const headerError = headerWriteError(input.headers);
    if (headerError) throw invalid('These headers cannot be stored as given', { headers: headerError });
    if (Object.keys(input.headers).length > 0 && !this.secrets.available) {
      throw invalid('This installation has no INTEGRATION_SECRET_KEY, so headers cannot be stored safely', { headers: 'no_key' });
    }
    const sealedHeaders = sealHeadersForStorage(this.secrets, input.headers);
    return withTransaction(this.pool, async (tx) => {
      const r = await tx.query(
        `INSERT INTO integration_endpoints (integration_id, direction, url, method, headers, headers_cipher, body_template, timeout_ms, secret_cipher, cycle_node_id, owner_user_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [
          integrationId,
          input.direction,
          input.url ?? null,
          input.method,
          JSON.stringify(sealedHeaders.stored),
          sealedHeaders.cipher,
          input.bodyTemplate ?? null,
          input.timeoutMs,
          input.secret ? this.secrets.seal(input.secret) : null,
          input.cycleNodeId ?? null,
          p.id,
        ],
      );
      // Saving an outbound address registers its destination as pending;
      // nothing is called until an administrator approves it.
      const destination = input.direction === 'outbound' && input.url
        ? await this.destinations.ensurePending(input.url, 'integration_endpoint', p.id, tx)
        : null;
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'integration',
        entityId: integrationId,
        action: 'add_endpoint',
        before: null,
        after: { direction: input.direction, url: input.url ?? null, method: input.method, hasSecret: Boolean(input.secret), destinationId: destination?.id ?? null, destinationStatus: destination?.status ?? null },
      });
      return { id: r.rows[0].id as string, destination: destination ? { id: destination.id, status: destination.status } : null };
    });
  };
