import { CALL_STOPPED_BY_REVOKED_CONNECTION, MAX_ATTEMPTS } from './summaries-and-inputs.js';
import type { Tx, RevokeReason } from './summaries-and-inputs.js';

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

export const INTEGRATION_MAX_ATTEMPTS = MAX_ATTEMPTS;
