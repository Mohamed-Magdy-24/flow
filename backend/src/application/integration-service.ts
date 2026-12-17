import { createHash, randomBytes } from 'node:crypto';
import type pg from 'pg';
import { assertFieldsEditable, automationBody, maySeeAmount, visibleFieldKeys } from '../domain/rules/fields.js';
import { formSchemaDef } from '../domain/form-schema.js';
import { findReferenceField } from '../domain/reference-fields.js';
import { backoffSeconds, givesUpAfter } from '../domain/integration-retry.js';
import { DEFAULT_INSTALLATION_CURRENCY } from '../domain/currency.js';
import type { ReferenceService } from './reference-service.js';
import { z } from 'zod';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { hasSiteAccess, type Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { IntegrationSecret } from '../infrastructure/security/integration-secret.js';
import { canOpenDocument } from './document-visibility.js';
import { pinnedRequest } from '../infrastructure/http/pinned-outbound.js';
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
const MAX_ATTEMPTS = 5;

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

interface ConnectionRow {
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
 */
export class IntegrationService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly secrets: IntegrationSecret,
    private readonly users: UserRepository,
    private readonly docs: DocumentRepository,
    /** The values an external system writes onto papers: held beside the paper, never in its payload. */
    private readonly references?: ReferenceService,
    /** Given to a paper an inbound record raises without naming a currency of its own. */
    private readonly installationCurrency: string = DEFAULT_INSTALLATION_CURRENCY,
  ) {}

  /** Who may connect an account of their own: the people who administer integrations. */
  private requireConnector(p: Principal): void {
    if (!can(p, 'admin.integrations')) throw forbidden('Only the CFO, GM or administrator can connect an account');
  }

  private async loadConnection(id: string): Promise<ConnectionRow> {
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

  private assertOwner(p: Principal, row: ConnectionRow): void {
    if (row.owner_user_id !== p.id) throw forbidden('Only the person whose connection this is can change it');
  }

  /**
   * The owner of one connection, for the parts of the link that act on it outside this service: a source is
   * added to a connection, and a rule is written on it, only by the person whose connection it is.
   */
  async assertOwnerOf(p: Principal, integrationId: string): Promise<void> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    this.assertLive(row);
  }

  /**
   * May this person use this connection — their own, or one shared with them?
   * Reading through a connection (the Navision archive view) is a use, so it
   * answers here, with whose connection it is, for the audit line.
   */
  async assertUsable(p: Principal, integrationId: string): Promise<{ ownerId: string | null; mine: boolean; shareId: string | null }> {
    const usable = await this.usable(p);
    const found = usable.find((c) => c.id === integrationId);
    if (!found) throw notFound('Connection not found');
    return { ownerId: found.owner.id, mine: found.mine, shareId: found.sharedWithMe?.shareId ?? null };
  }

  private assertLive(row: ConnectionRow): void {
    if (row.revoked_at) throw conflict('This connection is revoked', { reason: row.revoked_reason ?? 'revoked' });
  }

  private summary(row: ConnectionRow, p: Principal): ConnectionSummary {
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
  private async selectConnections(p: Principal, includeEveryone: boolean): Promise<ConnectionRow[]> {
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
             OR (s.subject_kind = 'site' AND s.subject_site_id = ANY($3::uuid[])))
         ORDER BY s.created_at
         LIMIT 1
       ) sh ON true
       LEFT JOIN users sharer ON sharer.id = sh.shared_by_user_id
       LEFT JOIN users subject_user ON subject_user.id = sh.subject_user_id
       LEFT JOIN sites site ON site.id = sh.subject_site_id
       WHERE i.revoked_at IS NULL AND ($4::bool OR i.owner_user_id = $1 OR sh.id IS NOT NULL)
       ORDER BY (i.owner_user_id = $1) DESC, i.code`,
      [p.id, [...p.roles], [...p.siteIds], includeEveryone],
    );
    return r.rows;
  }

  /** The connections this account may use: its own and the ones shared with it. */
  async usable(p: Principal): Promise<ConnectionSummary[]> {
    const rows = await this.selectConnections(p, false);
    return rows.filter((r) => r.enabled).map((r) => this.summary(r, p));
  }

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
      canConnect: can(p, 'admin.integrations'),
      usable: rows.length,
      sendable: rows.filter((c) => c.sendableEndpoints > 0).length,
      // False when the installation has no key to seal a secret with, so the screen can say so before
      // the person types one instead of refusing the save afterwards.
      sealingAvailable: this.secrets.available,
    };
  }

  // ---------------------------------------------------------------- configuration

  async list(p: Principal): Promise<ConnectionSummary[]> {
    const rows = await this.selectConnections(p, can(p, 'admin.integrations'));
    return rows.map((r) => this.summary(r, p));
  }

  /** A connection is created by a person for themselves; the secret that follows is theirs. */
  async create(p: Principal, input: IntegrationInput): Promise<{ id: string }> {
    this.requireConnector(p);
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

  /**
   * One connection in full. The owner sees its endpoints, its tokens and the people it is shared with.
   * Anybody else — including an administrator — gets what says a connection exists, whose it is and
   * whether it is healthy, and nothing that could be used to read data through it.
   */
  async detail(p: Principal, id: string) {
    const row = await this.loadConnection(id);
    const mine = row.owner_user_id === p.id;
    const shared = await this.sharedWith(p, id);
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

  /** The active share, if any, that opens this connection for the principal. */
  private async sharedWith(p: Principal, id: string): Promise<ConnectionSummary['sharedWithMe']> {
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
           OR (s.subject_kind = 'site' AND s.subject_site_id = ANY($4::uuid[])))
       ORDER BY s.created_at LIMIT 1`,
      [id, p.id, [...p.roles], [...p.siteIds]],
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

  async addEndpoint(p: Principal, integrationId: string, input: EndpointInput): Promise<{ id: string }> {
    const row = await this.loadConnection(integrationId);
    this.assertOwner(p, row);
    this.assertLive(row);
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
      const r = await tx.query(
        `INSERT INTO integration_mappings (integration_id, target_kind, type_code, site_id, status_code, created_by_user_id,
                                           idempotency_field, required_fields, field_map, source_id, trigger_status_code,
                                           reference_field, target_entity_set, code_response_field, update_method)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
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
  private async assertPushRule(integrationId: string, input: MappingInput): Promise<void> {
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

  // ---------------------------------------------------------------- sharing

  private async shareRecords(integrationId: string): Promise<ShareRecord[]> {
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
      const role = await new RoleRepository().byCode(this.pool, input.role!);
      if (!role || !role.active) throw invalid('That is not a role this installation knows', { role: 'unknown' });
    }
    if (input.subjectKind === 'user' && input.userId === p.id) throw invalid('This connection is already yours', { userId: 'self' });
    if (input.subjectKind === 'user') {
      const u = await this.pool.query(`SELECT 1 FROM users WHERE id = $1 AND status = 'active'`, [input.userId]);
      if (!u.rows.length) throw invalid('That account is not active', { userId: 'unknown' });
    }
    if (input.subjectKind === 'site') {
      const site = await this.pool.query('SELECT 1 FROM sites WHERE id = $1', [input.siteId]);
      if (!site.rows.length) throw invalid('That factory does not exist', { siteId: 'unknown' });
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
    const endpoint = await this.pool.query(
      `SELECT id, url, method, headers, timeout_ms, secret_cipher FROM integration_endpoints
       WHERE integration_id = $1 AND direction = 'outbound' AND url IS NOT NULL ORDER BY created_at LIMIT 1`,
      [integrationId],
    );
    const ep = endpoint.rows[0];
    if (!ep) throw invalid('This connection has no outbound address to test', { endpoint: 'missing' });
    const body = { event: 'connection.test', connection: row.code, at: new Date().toISOString() };
    const result = await this.attempt({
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

  private async recordHealth(integrationId: string, ok: boolean, error: string | null): Promise<void> {
    await this.pool.query(
      `UPDATE integrations SET health_state = $2, health_checked_at = now(), health_error = $3, updated_at = now() WHERE id = $1`,
      [integrationId, ok ? 'healthy' : 'unhealthy', ok ? null : (error ?? 'unknown').slice(0, 500)],
    );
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
              i.enabled, i.revoked_at, i.revoked_reason, i.owner_user_id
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
      `SELECT e.id, e.url, e.body_template, i.id AS integration_id, i.owner_user_id AS connection_owner, sh.id AS share_id
       FROM integration_endpoints e
       JOIN integrations i ON i.id = e.integration_id
       LEFT JOIN LATERAL (
         SELECT s.id FROM integration_shares s
         WHERE s.integration_id = i.id AND s.revoked_at IS NULL
           AND ((s.subject_kind = 'user' AND s.subject_user_id = $1)
             OR (s.subject_kind = 'role' AND s.subject_role = ANY($2::text[]))
             OR (s.subject_kind = 'site' AND s.subject_site_id = ANY($3::uuid[])))
         ORDER BY s.created_at LIMIT 1
       ) sh ON true
       WHERE e.direction = 'outbound' AND i.enabled AND i.revoked_at IS NULL
         AND (i.owner_user_id = $1 OR sh.id IS NOT NULL)
         AND ($4::uuid IS NULL OR i.id = $4)
         AND ($5::uuid IS NULL OR e.cycle_node_id IS NULL OR e.cycle_node_id = $5)`,
      [actor.id, [...actor.roles], [...actor.siteIds], integrationId, nodeId ?? null],
    );
    let queued = 0;
    for (const endpoint of endpoints.rows) {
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
    const usable = row.owner_user_id === p.id || (await this.sharedWith(p, integrationId)) !== null;
    if (!usable) throw forbidden('This connection is not yours and has not been shared with you');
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

  /** One HTTP attempt with the sealed secret opened on the server; the secret never leaves this method. */
  private async attempt(input: {
    url: string;
    method: string;
    headers: Record<string, string>;
    timeoutMs: number;
    secretCipher: string | null;
    body: unknown;
  }): Promise<{ ok: boolean; status: number | null; text: string; latencyMs: number; error: string | null }> {
    const started = Date.now();
    try {
      const headers: Record<string, string> = { 'content-type': 'application/json', ...input.headers };
      const secret = this.secrets.open(input.secretCipher);
      if (secret) headers.authorization = `Bearer ${secret}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), input.timeoutMs);
      // Pinned + judged: an explicitly configured endpoint may live on the LAN
      // (audit-logged on save), but a metadata address is refused however the
      // name resolves, and the socket dials only the judged address.
      const res = await pinnedRequest(input.url, { policy: 'lan', method: input.method, headers, body: JSON.stringify(input.body ?? {}), signal: controller.signal }).finally(() => clearTimeout(timer));
      const text = res.text;
      if (res.ok) return { ok: true, status: res.status, text, latencyMs: Date.now() - started, error: null };
      return { ok: false, status: res.status, text, latencyMs: Date.now() - started, error: `HTTP ${res.status}: ${text.slice(0, 300)}` };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, status: null, text: '', latencyMs: Date.now() - started, error: message };
    }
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
    const due = await this.pool.query(
      `SELECT c.id, c.attempt, c.request, c.event, c.integration_id, e.url, e.method, e.headers, e.timeout_ms, e.secret_cipher
       FROM integration_calls c
       LEFT JOIN integration_endpoints e ON e.id = c.endpoint_id
       JOIN integrations i ON i.id = c.integration_id
       WHERE c.direction = 'outbound' AND c.state IN ('pending', 'failed') AND c.endpoint_id IS NOT NULL
         AND i.enabled AND i.revoked_at IS NULL
         AND (c.next_attempt_at IS NULL OR c.next_attempt_at <= now())
       ORDER BY c.created_at LIMIT $1`,
      [limit],
    );
    let sent = 0;
    let failed = 0;
    let dead = 0;
    for (const row of due.rows) {
      const attempt = (row.attempt as number) ?? 1;
      const result = row.url
        ? await this.attempt({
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
          `UPDATE integration_calls SET state = 'delivered', attempt = $2, response_status = $3, response_body = $4, latency_ms = $5, error = NULL, updated_at = now() WHERE id = $1`,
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
    return { sent, failed, dead, stopped: (stoppedConnection.rows[0].n as number) + (stoppedShare.rows[0].n as number) };
  }

  /** Puts a dead call back in the queue, keeping its history and its payload. Only its connection's owner. */
  async replay(p: Principal, callId: string): Promise<void> {
    const r = await this.pool.query(`SELECT id, direction, integration_id, owner_user_id FROM integration_calls WHERE id = $1`, [callId]);
    if (r.rowCount === 0) throw notFound('Call not found');
    if (r.rows[0].direction !== 'outbound') throw invalid('Only an outbound call can be replayed', { direction: 'inbound' });
    const connection = r.rows[0].integration_id ? await this.loadConnection(r.rows[0].integration_id as string) : null;
    if (connection && connection.owner_user_id !== p.id) throw forbidden('Only the person whose connection carried this call can replay it');
    if (connection?.revoked_at) throw conflict('This connection is revoked', { reason: connection.revoked_reason ?? 'revoked' });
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
