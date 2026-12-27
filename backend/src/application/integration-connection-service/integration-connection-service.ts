import { __IntegrationConnectionService_addMapping as __delegate_IntegrationConnectionService_addMapping, __IntegrationConnectionService_detail as __delegate_IntegrationConnectionService_detail } from './mappings-and-detail.js';
import { __IntegrationConnectionService_update as __delegate_IntegrationConnectionService_update, __IntegrationConnectionService_share as __delegate_IntegrationConnectionService_share, __IntegrationConnectionService_addEndpoint as __delegate_IntegrationConnectionService_addEndpoint } from './update-share-and-endpoints.js';
import { __IntegrationConnectionService_test as __delegate_IntegrationConnectionService_test, __IntegrationConnectionService_revokeShare as __delegate_IntegrationConnectionService_revokeShare, __IntegrationConnectionService_issueToken as __delegate_IntegrationConnectionService_issueToken, __IntegrationConnectionService_revoke as __delegate_IntegrationConnectionService_revoke } from './testing-and-revocation.js';
import { conflict, forbidden, invalid, notFound } from '../../shared/errors.js';
import { can } from '../../domain/capabilities.js';
import { hasSiteAccess, type Principal } from '../../domain/authorization.js';
import { isPersonalLink } from '../../domain/factory-binding.js';
import { formSchemaDef } from '../../domain/form-schema.js';
import { findReferenceField } from '../../domain/reference-fields.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { IntegrationCore, type ConnectionSummary, type EndpointInput, type IntegrationInput, type MappingInput, type RevokeReason, type ShareInput, type ShareRecord } from '../integration-core.js';

export class IntegrationConnectionService extends IntegrationCore {
  /** The connections a paper can be sent through: they have an outbound address. */
async sendable(p: Principal): Promise<ConnectionSummary[]> {
    const rows = await this.usable(p);
    return rows.filter((c) => c.sendableEndpoints > 0);
  }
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
async list(p: Principal): Promise<ConnectionSummary[]> {
    const admin = can(p, 'admin.integrations');
    const rows = await this.selectConnections(p, admin);
    // A personal link is invisible to everybody but its owner (an administrator
    // sees metadata only, to stop a compromised account); a legacy share on
    // one does not even list it.
    return rows.filter((r) => admin || !isPersonalLink(r.site_id) || r.owner_user_id === p.id).map((r) => this.summary(r, p));
  }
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
 async assertBindableSite(p: Principal, siteId: string): Promise<void> {
    const site = await this.pool.query('SELECT 1 FROM sites WHERE id = $1 AND active', [siteId]);
    if (!site.rows.length) throw invalid('That factory does not exist', { siteId: 'unknown' });
    if (!hasSiteAccess(p, siteId)) throw forbidden('You cannot bind a connection to a factory outside your access');
  }
async revokeToken(p: Principal, integrationId: string, tokenId: string): Promise<void> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    const r = await this.pool.query('UPDATE integration_tokens SET revoked_at = now() WHERE id = $1 AND integration_id = $2 AND revoked_at IS NULL', [tokenId, integrationId]);
    if (r.rowCount === 0) throw notFound('Token not found');
  }
 async assertPushRule(integrationId: string, input: MappingInput): Promise<void> {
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
async deleteMapping(p: Principal, integrationId: string, mappingId: string): Promise<void> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    await withTransaction(this.pool, async (tx) => {
      const gone = await tx.query('DELETE FROM integration_mappings WHERE id = $1 AND integration_id = $2 RETURNING target_kind, type_code, site_id', [mappingId, integrationId]);
      if (gone.rowCount === 0) throw notFound('Mapping not found');
      await this.audit.append(tx, { actorId: p.id, entity: 'integration', entityId: integrationId, action: 'remove_mapping', before: gone.rows[0], after: null });
    });
  }
async shares(p: Principal, integrationId: string): Promise<ShareRecord[]> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    return this.shareRecords(integrationId);
  }

  addMapping(p: Principal, integrationId: string, input: MappingInput): Promise<{ id: string }> { return __delegate_IntegrationConnectionService_addMapping.call(this, p, integrationId, input); }
  detail(p: Principal, id: string): Promise<{ sharedWithMe: { shareId: string; subject: "user" | "role" | "site"; subjectLabel: string | null; sharedBy: { id: string; name: string; }; } | null; endpoints: never[]; mappings: never[]; tokens: never[]; shares: never[]; full: false; id: string; code: string; nameEn: string; nameAr: string; siteId: string | null; siteNameEn: string | null; siteNameAr: string | null; enabled: boolean; mine: boolean; owner: { id: string | null; name: string | null; }; health: "unknown" | "healthy" | "unhealthy"; healthCheckedAt: string | null; healthError: string | null; outboundEndpoints: number; sendableEndpoints: number; revokedAt: string | null; revokedReason: string | null; } | { endpoints: { id: string; direction: "inbound" | "outbound"; url: string | null; method: string; headers: {[key: string]: string}; bodyTemplate: string | null; timeoutMs: number; hasSecret: boolean; cycleNodeId: string | null; }[]; mappings: { id: string; targetKind: "create_document" | "update_fields" | "change_status"; typeCode: string | null; siteId: string | null; statusCode: string | null; createdByUserId: string | null; idempotencyField: string; requiredFields: string[]; fieldMap: {[key: string]: string}; }[]; tokens: { id: string; label: string; createdAt: string; lastUsedAt: string | null; revokedAt: string | null; }[]; shares: ShareRecord[]; full: true; id: string; code: string; nameEn: string; nameAr: string; siteId: string | null; siteNameEn: string | null; siteNameAr: string | null; enabled: boolean; mine: boolean; owner: { id: string | null; name: string | null; }; sharedWithMe: { shareId: string; subject: "user" | "role" | "site"; subjectLabel: string | null; sharedBy: { id: string; name: string; }; } | null; health: "unknown" | "healthy" | "unhealthy"; healthCheckedAt: string | null; healthError: string | null; outboundEndpoints: number; sendableEndpoints: number; revokedAt: string | null; revokedReason: string | null; }> { return __delegate_IntegrationConnectionService_detail.call(this, p, id); }
  update(p: Principal, id: string, input: Partial<IntegrationInput>): Promise<void> { return __delegate_IntegrationConnectionService_update.call(this, p, id, input); }
  share(p: Principal, integrationId: string, input: ShareInput): Promise<{ id: string }> { return __delegate_IntegrationConnectionService_share.call(this, p, integrationId, input); }
  addEndpoint(p: Principal, integrationId: string, input: EndpointInput): Promise<{ id: string; destination: { id: string; status: string } | null }> { return __delegate_IntegrationConnectionService_addEndpoint.call(this, p, integrationId, input); }
  test(p: Principal, integrationId: string): Promise<{ ok: boolean; status: number | null; latencyMs: number; error: string | null }> { return __delegate_IntegrationConnectionService_test.call(this, p, integrationId); }
  revokeShare(p: Principal, integrationId: string, shareId: string): Promise<{ stopped: number }> { return __delegate_IntegrationConnectionService_revokeShare.call(this, p, integrationId, shareId); }
  issueToken(p: Principal, integrationId: string, label: string): Promise<{ token: string }> { return __delegate_IntegrationConnectionService_issueToken.call(this, p, integrationId, label); }
  revoke(p: Principal, integrationId: string, reason?: RevokeReason): Promise<{ stopped: number }> { return __delegate_IntegrationConnectionService_revoke.call(this, p, integrationId, reason); }
}

