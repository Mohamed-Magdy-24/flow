import { __IntegrationCore_summary as __delegate_IntegrationCore_summary, __IntegrationCore_shareRecords as __delegate_IntegrationCore_shareRecords, __IntegrationCore_sharedWith as __delegate_IntegrationCore_sharedWith } from './summaries-and-inputs.js';
import type pg from 'pg';
import { conflict, forbidden, notFound } from '../../shared/errors.js';
import { resolveScopeSiteIds, siteScope, type Principal } from '../../domain/authorization.js';
import { can } from '../../domain/capabilities.js';
import { boundConnectionUsableBy } from '../../domain/factory-binding.js';
import type { ReferenceService } from '../reference-service.js';
import type { IntegrationTransport } from '../ports.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { DocumentRepository } from '../../infrastructure/repositories/document-repository.js';
import type { RoleRepository } from '../../infrastructure/repositories/role-repository.js';
import type { UserRepository } from '../../infrastructure/repositories/user-repository.js';
import type { IntegrationSecret } from '../../infrastructure/security/integration-secret.js';
import type { ConnectionRow, ConnectionSummary, ShareRecord } from './connection-rows-and-revocation.js';
import type { DestinationGate } from '../outbound-destination-service.js';

export abstract class IntegrationCore {
constructor(
     readonly pool: pg.Pool,
     readonly audit: AuditRepository,
     readonly secrets: IntegrationSecret,
     readonly transport: IntegrationTransport,
     readonly roles: RoleRepository,
     readonly users: UserRepository,
     readonly docs: DocumentRepository,
    /** The values an external system writes onto papers: held beside the paper, never in its payload. */
     readonly references: ReferenceService | undefined,
    /** Given to a paper an inbound record raises without naming a currency of its own. */
     readonly installationCurrency: string,
    /** The SSRF destination registry gate, from the composition root. */
     readonly destinations: DestinationGate,
  ) {}
 isIntegrationAdmin(p: Principal): boolean {
    return can(p, 'admin.integrations');
  }
 requireConnector(p: Principal, siteId: string | null | undefined): void {
    if (this.isIntegrationAdmin(p)) return;
    if (!siteId) throw forbidden('Only an integration administrator can create a company connection; link your own account to a factory you can access');
    if (!can(p, 'integrations.ownAccount', siteId)) throw forbidden('Linking your own external account is not open to your account for this factory');
  }
 requireOwnAccountRight(p: Principal, siteId: string | null): void {
    if (this.isIntegrationAdmin(p)) return;
    if (!siteId || !can(p, 'integrations.ownAccount', siteId)) {
      throw forbidden('Only an integration administrator can configure a company connection');
    }
  }
 async loadConnection(id: string): Promise<ConnectionRow> {
    const r = await this.pool.query<ConnectionRow>(
      `SELECT i.id, i.code, i.name_en, i.name_ar, i.site_id, i.enabled, i.owner_user_id, i.revoked_at, i.revoked_reason,
              i.health_state, i.health_checked_at, i.health_error, owner.full_name AS owner_name,
              NULL::uuid AS share_id, NULL::text AS share_kind, NULL::text AS share_role, NULL::uuid AS share_site_id,
              NULL::text AS share_site_name, NULL::text AS share_subject_user_name, NULL::text AS shared_by_name,
              NULL::uuid AS shared_by_user_id,
              (SELECT count(*)::int FROM integration_endpoints e WHERE e.integration_id = i.id AND e.direction = 'outbound') AS outbound_endpoints,
              (SELECT count(*)::int FROM integration_endpoints e WHERE e.integration_id = i.id AND e.direction = 'outbound' AND e.url IS NOT NULL) AS sendable_endpoints,
              (SELECT count(*)::int FROM integration_tokens t WHERE t.integration_id = i.id AND t.revoked_at IS NULL) AS tokens,
              (SELECT count(*)::int FROM integration_mappings m WHERE m.integration_id = i.id) AS mappings
       FROM integrations i LEFT JOIN users owner ON owner.id = i.owner_user_id
       WHERE i.id = $1`,
      [id],
    );
    const row = r.rows[0];
    if (!row) throw notFound('Connection not found');
    return row;
  }
 assertOwner(p: Principal, row: ConnectionRow): void {
    if (row.owner_user_id !== p.id) throw forbidden('Only the person whose connection this is can change it');
  }
async assertOwnerOf(p: Principal, integrationId: string): Promise<{ siteId: string | null }> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    this.assertLive(row);
    // A personal link stops working the moment its owner loses the factory:
    // adding a source, testing or writing back all refuse until reach returns.
    if (!boundConnectionUsableBy(p, row.owner_user_id, row.site_id)) {
      throw forbidden('This connection belongs to a factory outside your access');
    }
    this.requireOwnAccountRight(p, row.site_id);
    return { siteId: row.site_id };
  }
async assertUsable(p: Principal, integrationId: string): Promise<{ ownerId: string | null; mine: boolean; shareId: string | null; siteId: string | null }> {
    // One row, not every usable connection: this gate runs on each browse/pull,
    // and usable() pays four correlated counts per connection the person holds.
    const row = (await this.selectConnections(p, false, integrationId))[0];
    if (!row || !row.enabled || !boundConnectionUsableBy(p, row.owner_user_id, row.site_id)
      || (row.site_id !== null && !this.isIntegrationAdmin(p) && !can(p, 'integrations.ownAccount', row.site_id))
      || (row.owner_user_id !== p.id && (row.site_id !== null || row.share_id === null))) {
      throw notFound('Connection not found');
    }
    return {
      ownerId: row.owner_user_id,
      mine: row.owner_user_id === p.id,
      shareId: row.site_id === null ? row.share_id : null,
      siteId: row.site_id,
    };
  }
 assertLive(row: ConnectionRow): void {
    if (row.revoked_at) throw conflict('This connection is revoked', { reason: row.revoked_reason ?? 'revoked' });
  }
async usable(p: Principal): Promise<ConnectionSummary[]> {
    const rows = await this.selectConnections(p, false);
    // A factory-bound connection is a personal link: only its owner uses it,
    // and only while they reach its factory. A legacy share on one opens
    // nothing; each person links their own external account instead.
    // Denying integrations.ownAccount stops an existing personal link too,
    // not only creating/configuring one; administrators keep their own.
    return rows
      .filter((r) => r.enabled && boundConnectionUsableBy(p, r.owner_user_id, r.site_id))
      .filter((r) => r.site_id === null || this.isIntegrationAdmin(p) || can(p, 'integrations.ownAccount', r.site_id))
      .map((r) => this.summary(r, p));
  }
 async recordHealth(integrationId: string, ok: boolean, error: string | null): Promise<void> {
    await this.pool.query(
      `UPDATE integrations SET health_state = $2, health_checked_at = now(), health_error = $3, updated_at = now() WHERE id = $1`,
      [integrationId, ok ? 'healthy' : 'unhealthy', ok ? null : (error ?? 'unknown').slice(0, 500)],
    );
  }

  selectConnections(p: Principal, includeEveryone: boolean, onlyId?: string): Promise<ConnectionRow[]> { return __IntegrationCore_selectConnections.call(this, p, includeEveryone, onlyId); }
  summary(row: ConnectionRow, p: Principal): ConnectionSummary { return __delegate_IntegrationCore_summary.call(this, row, p); }
  shareRecords(integrationId: string): Promise<ShareRecord[]> { return __delegate_IntegrationCore_shareRecords.call(this, integrationId); }
  sharedWith(p: Principal, id: string): Promise<ConnectionSummary['sharedWithMe']> { return __delegate_IntegrationCore_sharedWith.call(this, p, id); }
}


export const __IntegrationCore_selectConnections: IntegrationCore['selectConnections'] = async function(this: IntegrationCore, p: Principal, includeEveryone: boolean, onlyId?: string) {
    const resolved = await resolveScopeSiteIds(this.pool, siteScope(p));
    const r = await this.pool.query<ConnectionRow>(
      `SELECT i.id, i.code, i.name_en, i.name_ar, i.site_id, i.enabled, i.owner_user_id, i.revoked_at, i.revoked_reason,
              i.health_state, i.health_checked_at, i.health_error, owner.full_name AS owner_name,
              sh.id AS share_id, sh.subject_kind AS share_kind, sh.subject_role AS share_role,
              sh.subject_site_id AS share_site_id, site.name_en AS share_site_name,
              subject_user.full_name AS share_subject_user_name,
              sharer.full_name AS shared_by_name, sh.shared_by_user_id AS shared_by_user_id,
              (SELECT count(*)::int FROM integration_endpoints e WHERE e.integration_id = i.id AND e.direction = 'outbound') AS outbound_endpoints,
              (SELECT count(*)::int FROM integration_endpoints e WHERE e.integration_id = i.id AND e.direction = 'outbound' AND e.url IS NOT NULL) AS sendable_endpoints,
              (SELECT count(*)::int FROM integration_tokens t WHERE t.integration_id = i.id AND t.revoked_at IS NULL) AS tokens,
              (SELECT count(*)::int FROM integration_mappings m WHERE m.integration_id = i.id) AS mappings
       FROM integrations i
       LEFT JOIN users owner ON owner.id = i.owner_user_id
       LEFT JOIN LATERAL (
         SELECT s.* FROM integration_shares s
         WHERE s.integration_id = i.id AND s.revoked_at IS NULL
           AND ((s.subject_kind = 'user' AND s.subject_user_id = $1)
             OR (s.subject_kind = 'role' AND s.subject_role = ANY($2::text[]))
             OR (s.subject_kind = 'site' AND ($5::bool OR s.subject_site_id = ANY($3::uuid[]))))
         ORDER BY s.created_at
         LIMIT 1
       ) sh ON true
       LEFT JOIN users sharer ON sharer.id = sh.shared_by_user_id
       LEFT JOIN users subject_user ON subject_user.id = sh.subject_user_id
       LEFT JOIN sites site ON site.id = sh.subject_site_id
       WHERE i.revoked_at IS NULL AND ($4::bool OR i.owner_user_id = $1 OR sh.id IS NOT NULL)
         AND ($6::uuid IS NULL OR i.id = $6)
         AND (i.site_id IS NULL OR EXISTS (SELECT 1 FROM sites bound_site WHERE bound_site.id = i.site_id AND bound_site.active))
       ORDER BY (i.owner_user_id = $1) DESC, i.code`,
      [p.id, [...p.roles], resolved ?? [], includeEveryone, resolved === null, onlyId ?? null],
    );
    return r.rows;
  };
