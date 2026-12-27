import type pg from 'pg';
import { z } from 'zod';
import { visibleSiteIds, type Principal } from '../../domain/authorization.js';
import { judgeOutboundUrl } from '../../domain/outbound-url.js';
import { IntegrationCore } from './part_0.js';
import type { ConnectionRow } from './part_2.js';

const __proto_IntegrationCore_summary: IntegrationCore['summary'] = function(this: IntegrationCore, row: ConnectionRow, p: Principal) {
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
  };
try { IntegrationCore.prototype.summary = __proto_IntegrationCore_summary; } catch { queueMicrotask(() => { IntegrationCore.prototype.summary = __proto_IntegrationCore_summary; }); }

const __proto_IntegrationCore_shareRecords: IntegrationCore['shareRecords'] = async function(this: IntegrationCore, integrationId: string) {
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
  };
try { IntegrationCore.prototype.shareRecords = __proto_IntegrationCore_shareRecords; } catch { queueMicrotask(() => { IntegrationCore.prototype.shareRecords = __proto_IntegrationCore_shareRecords; }); }

const __proto_IntegrationCore_sharedWith: IntegrationCore['sharedWith'] = async function(this: IntegrationCore, p: Principal, id: string) {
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
  };
try { IntegrationCore.prototype.sharedWith = __proto_IntegrationCore_sharedWith; } catch { queueMicrotask(() => { IntegrationCore.prototype.sharedWith = __proto_IntegrationCore_sharedWith; }); }

export type Tx = pg.PoolClient;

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

export const MAX_ATTEMPTS = 5;

export const REVOKE_REASONS = ['owner_revoked', 'admin_revoked', 'account_suspended', 'account_deleted'] as const;

export type RevokeReason = (typeof REVOKE_REASONS)[number];

export const CALL_STOPPED_BY_REVOKED_CONNECTION = 'connection_revoked';

export const CALL_STOPPED_BY_REVOKED_SHARE = 'share_revoked';
