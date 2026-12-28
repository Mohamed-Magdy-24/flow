import { backoffSeconds, givesUpAfter } from '../../domain/integration-retry.js';
import { CALL_STOPPED_BY_REVOKED_CONNECTION, CALL_STOPPED_BY_REVOKED_SHARE } from '../integration-core.js';
import { IntegrationDispatchService } from './integration-dispatch-service.js';
import { DestinationNotApprovedError } from '../outbound-destination-service.js';
import { resolveSealedHeaders, sweepLegacyHeaders } from '../sealed-headers-store.js';
import { HeadersUnsealableError, type SealedHeadersRow } from '../../domain/sealed-headers.js';

export const __IntegrationDispatchService_dispatchDue: IntegrationDispatchService['dispatchDue'] = async function(this: IntegrationDispatchService, limit = 20) {
    // Migrate pre-122 plaintext headers a bounded batch per sweep; the
    // call paths below also seal any legacy row they touch first.
    await sweepLegacyHeaders(this.pool, this.secrets).catch(() => 0);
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
    const due = claimed.rows.length === 0 ? { rows: [] as {[key: string]: unknown}[] } : await this.pool.query(
      `SELECT c.id, c.attempt, c.request, c.event, c.integration_id, e.id AS endpoint_id, e.url, e.method, flow_endpoint_headers_sealed(e.id) AS headers_sealed, e.timeout_ms, flow_endpoint_secret_cipher(e.id) AS secret_cipher
       FROM integration_calls c
       LEFT JOIN integration_endpoints e ON e.id = c.endpoint_id
       WHERE c.id = ANY($1::uuid[])
       ORDER BY c.created_at`,
      [claimed.rows.map((r) => r.id as string)],
    );
    let sent = 0;
    let failed = 0;
    let dead = 0;
    let held = 0;
    for (const row of due.rows) {
      const attempt = (row.attempt as number) ?? 1;
      // Pending/revoked destination: hold the call queued (no attempt is
      // burned, nothing is dialed) so approval lets it go out as queued.
      let destination = null;
      if (row.url) {
        try {
          destination = await this.destinations.requireApproved(row.url as string, 'integration_endpoint');
        } catch (err) {
          if (!(err instanceof DestinationNotApprovedError)) throw err;
          held += 1;
          await this.pool.query(
            `UPDATE integration_calls SET error = $2, next_attempt_at = now() + interval '60 seconds', updated_at = now() WHERE id = $1`,
            [row.id, err.message.slice(0, 2000)],
          );
          continue;
        }
      }
      let callHeaders: {[key: string]: string} | null = null;
      let headersError: string | null = null;
      if (row.url && destination) {
        try {
          callHeaders = await resolveSealedHeaders(this.pool, this.secrets, 'integration_endpoints', row.endpoint_id as string, row.headers_sealed as SealedHeadersRow | null);
        } catch (err) {
          if (!(err instanceof HeadersUnsealableError)) throw err;
          headersError = err.message;
        }
      }
      const result = headersError
        ? { ok: false, status: null, text: '', latencyMs: 0, error: headersError }
        : row.url && destination && callHeaders
        ? await this.transport.attempt({
            url: row.url as string,
            destination,
            method: (row.method as string) ?? 'POST',
            headers: callHeaders,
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
    return { sent, failed, dead, held, stopped: (stoppedConnection.rows[0].n as number) + (stoppedShare.rows[0].n as number) + (stoppedBound.rows[0].n as number) };
  };
