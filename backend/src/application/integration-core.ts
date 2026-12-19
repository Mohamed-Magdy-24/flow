import type pg from 'pg';
import { z } from 'zod';
import { conflict, forbidden, notFound } from '../shared/errors.js';
import { visibleSiteIds, type Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { boundConnectionUsableBy } from '../domain/factory-binding.js';
import { DEFAULT_INSTALLATION_CURRENCY } from '../domain/currency.js';
import type { ReferenceService } from './reference-service.js';
import type { IntegrationTransport } from './ports.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import type { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { IntegrationSecret } from '../infrastructure/security/integration-secret.js';
import { judgeOutboundUrl } from '../domain/outbound-url.js';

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
    url: z.string().url().max(2000).nullable().optional().superRefine((value, ctx) => {
      if (!value) return;
      const verdict = judgeOutboundUrl(value);
      if (!verdict.ok) ctx.addIssue({ code: z.ZodIssueCode.custom, message: verdict.reason });
    }),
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
    targetKind: z.enum(['create_document', 'update_fields', 'change_status', 'push_document']),
    typeCode: z.string().max(20).nullable().optional(),
    siteId: z.string().uuid().nullable().optional(),
    statusCode: z.string().max(30).nullable().optional(),
    createdByUserId: z.string().uuid().nullable().optional(),
    idempotencyField: z.string().trim().min(1).max(60).default('id'),
    requiredFields: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
    fieldMap: z.record(z.string(), z.string().max(60)).default({}),
    /** The external source a push writes to, which must belong to the same connection. */
    sourceId: z.string().uuid().nullable().optional(),
    /** The status the person chose that sends a paper. Never a status the code names itself. */
    triggerStatusCode: z.string().trim().max(30).nullable().optional(),
    /** The reference field the answer's code is written to. */
    referenceField: z.string().trim().max(40).nullable().optional(),
    /** The record set a paper is written to, which is not always the one Flow reads. */
    targetEntitySet: z.string().trim().max(120).nullable().optional(),
    /** Where the code sits in the answer, as a dotted path such as No or value.0.No. */
    codeResponseField: z.string().trim().max(200).nullable().optional(),
    /** How an existing record is updated once the paper carries a code; OData v3 wants MERGE. */
    updateMethod: z.enum(['PATCH', 'MERGE', 'PUT']).default('PATCH'),
  })
  .strict();

/** A share names exactly one subject: a person, a role, or a factory. */
export const shareInput = z
  .object({
    subjectKind: z.enum(['user', 'role', 'site']),
    userId: z.string().uuid().optional(),
    role: z.string().trim().min(1).max(40).optional(),
    siteId: z.string().uuid().optional(),
    note: z.string().trim().max(200).optional(),
  })
  .strict();

export type IntegrationInput = z.infer<typeof integrationInput>;
export type EndpointInput = z.infer<typeof endpointInput>;
export type MappingInput = z.infer<typeof mappingInput>;
export type ShareInput = z.infer<typeof shareInput>;

/** A call that failed its last attempt is retried on this schedule, then given up on. */
export const MAX_ATTEMPTS = 5;

/**
 * Why a connection stopped, and why a call stopped. These are the reason codes an auditor reads: a
 * revoked connection and a revoked share both stop the calls that were waiting, and the call says which.
 */
export const REVOKE_REASONS = ['owner_revoked', 'admin_revoked', 'account_suspended', 'account_deleted'] as const;
export type RevokeReason = (typeof REVOKE_REASONS)[number];
export const CALL_STOPPED_BY_REVOKED_CONNECTION = 'connection_revoked';
export const CALL_STOPPED_BY_REVOKED_SHARE = 'share_revoked';

export interface ConnectionSummary {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  siteId: string | null;
  siteNameEn: string | null;
  siteNameAr: string | null;
  enabled: boolean;
  /** True when this account is the one that connected it. */
  mine: boolean;
  owner: { id: string | null; name: string | null };
  /** How a person reached a connection that is not theirs: who shared it, and with what. */
  sharedWithMe: { shareId: string; subject: 'user' | 'role' | 'site'; subjectLabel: string | null; sharedBy: { id: string; name: string } } | null;
  health: 'unknown' | 'healthy' | 'unhealthy';
  healthCheckedAt: string | null;
  healthError: string | null;
  outboundEndpoints: number;
  sendableEndpoints: number;
  tokens: number;
  mappings: number;
  revokedAt: string | null;
  revokedReason: string | null;
}

export interface ShareRecord {
  id: string;
  subjectKind: 'user' | 'role' | 'site';
  userId: string | null;
  userName: string | null;
  role: string | null;
  siteId: string | null;
  siteNameEn: string | null;
  siteNameAr: string | null;
  sharedByUserId: string;
  sharedByName: string;
  note: string | null;
  createdAt: string;
  revokedAt: string | null;
}

export interface CallRecord {
  id: string;
  integrationId: string | null;
  connectionCode: string | null;
  direction: 'inbound' | 'outbound';
  event: string | null;
  endpointUrl: string | null;
  documentId: string | null;
  idempotencyKey: string | null;
  /** The payload, kept for the person whose connection carried it; redacted for everybody else. */
  request: unknown;
  responseStatus: number | null;
  /** What the other side answered, kept for the connection's owner; redacted for everybody else. */
  responseBody: string | null;
  latencyMs: number | null;
  attempt: number;
  state: 'pending' | 'delivered' | 'failed' | 'dead';
  error: string | null;
  createdAt: string;
  /** Who used the connection, and whose connection it was. */
  actor: { id: string | null; name: string | null };
  owner: { id: string | null; name: string | null };
  viaShareId: string | null;
  mine: boolean;
}

export interface ConnectionRow {
  id: string;
  code: string;
  name_en: string;
  name_ar: string;
  site_id: string | null;
  enabled: boolean;
  owner_user_id: string | null;
  revoked_at: Date | null;
  revoked_reason: string | null;
  health_state: 'unknown' | 'healthy' | 'unhealthy';
  health_checked_at: Date | null;
  health_error: string | null;
  owner_name: string | null;
  share_id: string | null;
  share_kind: 'user' | 'role' | 'site' | null;
  share_role: string | null;
  share_site_id: string | null;
  share_site_name: string | null;
  share_subject_user_name: string | null;
  shared_by_name: string | null;
  shared_by_user_id: string | null;
  outbound_endpoints: number;
  sendable_endpoints: number;
  tokens: number;
  mappings: number;
}

/**
 * Integrations are configuration: an external system is described here (endpoint, token, mapping) and
 * the engine runs it. Every inbound and outbound call is written down with its payload, attempt,
 * latency and the real error, so a failure is visible, replayable, and never lost.
 *
 * A connection belongs to the person who created it, and its secret is theirs. Nobody else uses it
 * unless the owner shares it with them, and every use names both the person and the owner, so two
 * accountants with two ETA accounts never share one line in the audit trail.
 *
 * This core holds what both halves need — who may reach a connection, how it is summarised, and
 * its health. Configuring connections lives in IntegrationConnectionService; running calls lives
 * in IntegrationDispatchService; IntegrationService is the entry point that delegates to both.
 * The outbound HTTP attempt itself is the IntegrationTransport port, implemented in infrastructure.
 */
export abstract class IntegrationCore {
  constructor(
    protected readonly pool: pg.Pool,
    protected readonly audit: AuditRepository,
    protected readonly secrets: IntegrationSecret,
    protected readonly transport: IntegrationTransport,
    protected readonly roles: RoleRepository,
    protected readonly users: UserRepository,
    protected readonly docs: DocumentRepository,
    /** The values an external system writes onto papers: held beside the paper, never in its payload. */
    protected readonly references?: ReferenceService,
    /** Given to a paper an inbound record raises without naming a currency of its own. */
    protected readonly installationCurrency: string = DEFAULT_INSTALLATION_CURRENCY,
  ) {}

  /** Company connections are administered; a personal link is its owner's own right. */
  protected isIntegrationAdmin(p: Principal): boolean {
    return can(p, 'admin.integrations');
  }

  /**
   * Who may create a connection: an integration administrator (any shape), or
   * a person linking their own external account to a factory they reach —
   * the integrations.ownAccount right, which an administrator can deny per
   * person or per factory. An unbound connection is never a personal link.
   */
  protected requireConnector(p: Principal, siteId: string | null | undefined): void {
    if (this.isIntegrationAdmin(p)) return;
    if (!siteId) throw forbidden('Only an integration administrator can create a company connection; link your own account to a factory you can access');
    if (!can(p, 'integrations.ownAccount', siteId)) throw forbidden('Linking your own external account is not open to your account for this factory');
  }

  /** May this account configure this connection's own-account parts (source, test, write-back)? */
  protected requireOwnAccountRight(p: Principal, siteId: string | null): void {
    if (this.isIntegrationAdmin(p)) return;
    if (!siteId || !can(p, 'integrations.ownAccount', siteId)) {
      throw forbidden('Only an integration administrator can configure a company connection');
    }
  }

  protected async loadConnection(id: string): Promise<ConnectionRow> {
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

  protected assertOwner(p: Principal, row: ConnectionRow): void {
    if (row.owner_user_id !== p.id) throw forbidden('Only the person whose connection this is can change it');
  }

  /**
   * The owner of one connection, for the parts of the link that act on it outside this service: a source is
   * added to a connection, and a rule is written on it, only by the person whose connection it is.
   */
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

  /**
   * May this person use this connection — their own, or one shared with them?
   * Reading through a connection (the Navision archive view) is a use, so it
   * answers here, with whose connection it is, for the audit line.
   */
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

  protected assertLive(row: ConnectionRow): void {
    if (row.revoked_at) throw conflict('This connection is revoked', { reason: row.revoked_reason ?? 'revoked' });
  }

  protected summary(row: ConnectionRow, p: Principal): ConnectionSummary {
    return {
      id: row.id,
      code: row.code,
      nameEn: row.name_en,
      nameAr: row.name_ar,
      siteId: row.site_id,
      siteNameEn: null,
      siteNameAr: null,
      enabled: row.enabled,
      mine: row.owner_user_id === p.id,
      owner: { id: row.owner_user_id, name: row.owner_name },
      sharedWithMe: row.share_id
        ? {
            shareId: row.share_id,
            subject: row.share_kind ?? 'user',
            subjectLabel: row.share_kind === 'user' ? row.share_subject_user_name : row.share_kind === 'role' ? row.share_role : row.share_site_name,
            sharedBy: { id: row.shared_by_user_id ?? '', name: row.shared_by_name ?? '' },
          }
        : null,
      health: row.health_state,
      healthCheckedAt: row.health_checked_at ? row.health_checked_at.toISOString() : null,
      healthError: row.health_error,
      outboundEndpoints: row.outbound_endpoints,
      sendableEndpoints: row.sendable_endpoints,
      tokens: row.tokens,
      mappings: row.mappings,
      revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null,
      revokedReason: row.revoked_reason,
    };
  }

  /**
   * Every connection this account can reach: its own, the ones shared with it, and (for an
   * administrator) every connection in the installation as metadata only.
   */
  protected async selectConnections(p: Principal, includeEveryone: boolean, onlyId?: string): Promise<ConnectionRow[]> {
    const vis = visibleSiteIds(p);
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
      [p.id, [...p.roles], vis === 'all' ? [] : [...vis], includeEveryone, vis === 'all', onlyId ?? null],
    );
    return r.rows;
  }

  /** The connections this account may use: its own and the ones shared with it. */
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

  /** The active share, if any, that opens this connection for the principal. */
  protected async sharedWith(p: Principal, id: string): Promise<ConnectionSummary['sharedWithMe']> {
    const r = await this.pool.query(
      `SELECT s.id, s.subject_kind, s.subject_role, site.name_en AS site_name, subject_user.full_name AS user_name,
              s.shared_by_user_id, sharer.full_name AS shared_by_name
       FROM integration_shares s
       LEFT JOIN users subject_user ON subject_user.id = s.subject_user_id
       LEFT JOIN sites site ON site.id = s.subject_site_id
       LEFT JOIN users sharer ON sharer.id = s.shared_by_user_id
       WHERE s.integration_id = $1 AND s.revoked_at IS NULL
         AND ((s.subject_kind = 'user' AND s.subject_user_id = $2)
           OR (s.subject_kind = 'role' AND s.subject_role = ANY($3::text[]))
           OR (s.subject_kind = 'site' AND ($5::bool OR s.subject_site_id = ANY($4::uuid[]))))
       ORDER BY s.created_at LIMIT 1`,
      [id, p.id, [...p.roles], visibleSiteIds(p) === 'all' ? [] : [...visibleSiteIds(p)], visibleSiteIds(p) === 'all'],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      shareId: row.id as string,
      subject: row.subject_kind as 'user' | 'role' | 'site',
      subjectLabel: (row.subject_kind === 'user' ? row.user_name : row.subject_kind === 'role' ? row.subject_role : row.site_name) as string | null,
      sharedBy: { id: row.shared_by_user_id as string, name: row.shared_by_name as string },
    };
  }

  // ---------------------------------------------------------------- sharing

  protected async shareRecords(integrationId: string): Promise<ShareRecord[]> {
    const r = await this.pool.query(
      `SELECT s.id, s.subject_kind, s.subject_user_id, subject_user.full_name AS user_name, s.subject_role,
              s.subject_site_id, site.name_en AS site_name_en, site.name_ar AS site_name_ar,
              s.shared_by_user_id, sharer.full_name AS shared_by_name, s.note, s.created_at, s.revoked_at
       FROM integration_shares s
       LEFT JOIN users subject_user ON subject_user.id = s.subject_user_id
       LEFT JOIN sites site ON site.id = s.subject_site_id
       LEFT JOIN users sharer ON sharer.id = s.shared_by_user_id
       WHERE s.integration_id = $1
       ORDER BY s.revoked_at NULLS FIRST, s.created_at DESC`,
      [integrationId],
    );
    return r.rows.map((s) => ({
      id: s.id as string,
      subjectKind: s.subject_kind as 'user' | 'role' | 'site',
      userId: (s.subject_user_id as string | null) ?? null,
      userName: (s.user_name as string | null) ?? null,
      role: (s.subject_role as string | null) ?? null,
      siteId: (s.subject_site_id as string | null) ?? null,
      siteNameEn: (s.site_name_en as string | null) ?? null,
      siteNameAr: (s.site_name_ar as string | null) ?? null,
      sharedByUserId: s.shared_by_user_id as string,
      sharedByName: s.shared_by_name as string,
      note: (s.note as string | null) ?? null,
      createdAt: (s.created_at as Date).toISOString(),
      revokedAt: s.revoked_at ? (s.revoked_at as Date).toISOString() : null,
    }));
  }

  protected async recordHealth(integrationId: string, ok: boolean, error: string | null): Promise<void> {
    await this.pool.query(
      `UPDATE integrations SET health_state = $2, health_checked_at = now(), health_error = $3, updated_at = now() WHERE id = $1`,
      [integrationId, ok ? 'healthy' : 'unhealthy', ok ? null : (error ?? 'unknown').slice(0, 500)],
    );
  }
}

/**
 * Stops a connection inside the caller's transaction: its tokens, its waiting calls and the row itself.
 * Used by the person stopping their own connection and by the account lifecycle when somebody leaves,
 * so the reason is the same shape in both cases.
 */
export async function revokeConnectionInTx(
  tx: Tx,
  integrationId: string,
  reason: RevokeReason,
  actorId: string,
): Promise<{ stoppedCalls: number; revokedTokens: number }> {
  await tx.query(
    `UPDATE integrations SET revoked_at = now(), revoked_reason = $2, revoked_by_user_id = $3, updated_at = now()
     WHERE id = $1 AND revoked_at IS NULL`,
    [integrationId, reason, actorId],
  );
  const tokens = await tx.query('UPDATE integration_tokens SET revoked_at = now() WHERE integration_id = $1 AND revoked_at IS NULL', [integrationId]);
  const stopped = await tx.query(
    `WITH stopped AS (
       UPDATE integration_calls SET state = 'dead', error = $2, next_attempt_at = NULL, updated_at = now()
       WHERE integration_id = $1 AND direction = 'outbound' AND state IN ('pending', 'failed')
       RETURNING id
     ) SELECT count(*)::int AS n FROM stopped`,
    [integrationId, CALL_STOPPED_BY_REVOKED_CONNECTION],
  );
  return { stoppedCalls: stopped.rows[0].n as number, revokedTokens: tokens.rowCount ?? 0 };
}

/** Every connection an account owns stops when the account stops. Returns what it stopped. */
export async function revokeConnectionsOwnedBy(
  tx: Tx,
  ownerUserId: string,
  reason: RevokeReason,
  actorId: string,
): Promise<{ connections: number; stoppedCalls: number }> {
  const owned = await tx.query('SELECT id FROM integrations WHERE owner_user_id = $1 AND revoked_at IS NULL', [ownerUserId]);
  let stoppedCalls = 0;
  for (const row of owned.rows) {
    const r = await revokeConnectionInTx(tx, row.id as string, reason, actorId);
    stoppedCalls += r.stoppedCalls;
  }
  return { connections: owned.rowCount ?? 0, stoppedCalls };
}

/** Exposed for the test that a run is idempotent: the same key never makes a second paper. */
export const INTEGRATION_MAX_ATTEMPTS = MAX_ATTEMPTS;
