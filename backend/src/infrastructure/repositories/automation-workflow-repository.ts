import type { Db } from '../db/pool.js';
import type { AutomationDefinition } from '../../domain/automation-definition.js';
import type { AutomationReason } from '../../domain/automation-policy.js';
import {
  mapVersion,
  mapWorkflow,
  versionColumns,
  workflowColumns,
  type VersionRow,
  type WorkflowRow,
  type WorkflowStatus,
} from './automation-rows.js';

/**
 * Workflows and their versions: the definition a person edits, publishing it, the trigger index
 * that says who hears an event type, the webhook tokens that start a workflow from outside, the
 * delivery ledger, and the counts the list screen shows.
 */
export class AutomationWorkflowRepository {
  // ---------------------------------------------------------------- workflows and versions

  async listWorkflows(db: Db, includeArchived = false): Promise<WorkflowRow[]> {
    const r = await db.query(`SELECT ${workflowColumns} FROM automation_workflows ${includeArchived ? '' : 'WHERE archived_at IS NULL'} ORDER BY created_at DESC`);
    return r.rows.map(mapWorkflow);
  }

  async workflow(db: Db, id: string): Promise<WorkflowRow | null> {
    const r = await db.query(`SELECT ${workflowColumns} FROM automation_workflows WHERE id = $1`, [id]);
    return r.rows[0] ? mapWorkflow(r.rows[0]) : null;
  }

  async insertWorkflow(
    db: Db,
    p: { nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string; createdBy: string },
  ): Promise<WorkflowRow> {
    const r = await db.query(
      `INSERT INTO automation_workflows (name_en, name_ar, site_id, owner_user_id, acting_user_id, created_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${workflowColumns}`,
      [p.nameEn, p.nameAr, p.siteId, p.ownerUserId, p.actingUserId, p.createdBy],
    );
    return mapWorkflow(r.rows[0]!);
  }

  async updateWorkflow(
    db: Db,
    id: string,
    p: { nameEn?: string; nameAr?: string; siteId?: string | null; ownerUserId?: string; actingUserId?: string },
  ): Promise<void> {
    await db.query(
      `UPDATE automation_workflows SET
         name_en = COALESCE($2, name_en),
         name_ar = COALESCE($3, name_ar),
         site_id = CASE WHEN $4 THEN $5 ELSE site_id END,
         owner_user_id = COALESCE($6, owner_user_id),
         acting_user_id = COALESCE($7, acting_user_id),
         updated_at = now()
       WHERE id = $1`,
      [id, p.nameEn ?? null, p.nameAr ?? null, p.siteId !== undefined, p.siteId ?? null, p.ownerUserId ?? null, p.actingUserId ?? null],
    );
  }

  async setWorkflowStatus(db: Db, id: string, status: WorkflowStatus): Promise<void> {
    await db.query('UPDATE automation_workflows SET status = $2, updated_at = now() WHERE id = $1', [id, status]);
  }

  async setCurrentVersion(db: Db, id: string, versionId: string): Promise<void> {
    await db.query('UPDATE automation_workflows SET current_version_id = $2, updated_at = now() WHERE id = $1', [id, versionId]);
  }

  async archiveWorkflow(db: Db, id: string): Promise<void> {
    await db.query(`UPDATE automation_workflows SET archived_at = now(), status = 'paused', updated_at = now() WHERE id = $1`, [id]);
  }

  async versions(db: Db, workflowId: string): Promise<VersionRow[]> {
    const r = await db.query(`SELECT ${versionColumns} FROM automation_versions WHERE workflow_id = $1 ORDER BY version_no DESC`, [workflowId]);
    return r.rows.map(mapVersion);
  }

  async version(db: Db, id: string): Promise<VersionRow | null> {
    const r = await db.query(`SELECT ${versionColumns} FROM automation_versions WHERE id = $1`, [id]);
    return r.rows[0] ? mapVersion(r.rows[0]) : null;
  }

  async latestVersion(db: Db, workflowId: string): Promise<VersionRow | null> {
    const r = await db.query(`SELECT ${versionColumns} FROM automation_versions WHERE workflow_id = $1 ORDER BY version_no DESC LIMIT 1`, [workflowId]);
    return r.rows[0] ? mapVersion(r.rows[0]) : null;
  }

  /** Writes the next version of a workflow. A published version is never touched, only superseded. */
  async insertVersion(db: Db, p: { workflowId: string; definition: AutomationDefinition; createdBy: string }): Promise<VersionRow> {
    const r = await db.query(
      `INSERT INTO automation_versions (workflow_id, version_no, definition, created_by)
       VALUES ($1, COALESCE((SELECT max(version_no) FROM automation_versions WHERE workflow_id = $1), 0) + 1, $2, $3)
       RETURNING ${versionColumns}`,
      [p.workflowId, JSON.stringify(p.definition), p.createdBy],
    );
    return mapVersion(r.rows[0]!);
  }

  async updateDraftVersion(db: Db, id: string, definition: AutomationDefinition): Promise<void> {
    await db.query(`UPDATE automation_versions SET definition = $2 WHERE id = $1 AND status = 'draft'`, [id, JSON.stringify(definition)]);
  }

  async publishVersion(db: Db, p: { workflowId: string; versionId: string; publishedBy: string }): Promise<void> {
    await db.query(`UPDATE automation_versions SET status = 'superseded' WHERE workflow_id = $1 AND status = 'published'`, [p.workflowId]);
    await db.query(`UPDATE automation_versions SET status = 'published', published_at = now(), published_by = $2 WHERE id = $1`, [p.versionId, p.publishedBy]);
    await db.query('UPDATE automation_workflows SET current_version_id = $2, status = CASE WHEN status = \'draft\' THEN \'live\' ELSE status END, updated_at = now() WHERE id = $1', [
      p.workflowId,
      p.versionId,
    ]);
  }

  /** The trigger index: which live version hears which trigger type, so the paper side asks one question. */
  async replaceTriggerIndex(db: Db, p: { workflowId: string; versionId: string; types: readonly string[] }): Promise<void> {
    await db.query('DELETE FROM automation_trigger_index WHERE workflow_id = $1', [p.workflowId]);
    for (const type of new Set(p.types)) {
      await db.query('INSERT INTO automation_trigger_index (workflow_id, version_id, trigger_type) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [p.workflowId, p.versionId, type]);
    }
  }

  async clearTriggerIndex(db: Db, workflowId: string): Promise<void> {
    await db.query('DELETE FROM automation_trigger_index WHERE workflow_id = $1', [workflowId]);
  }

  /** Every live workflow that hears this trigger type, with the version it is on. */
  async subscribers(db: Db, type: string): Promise<{ workflowId: string; versionId: string }[]> {
    const r = await db.query<{ workflow_id: string; version_id: string }>(
      `SELECT i.workflow_id, i.version_id
         FROM automation_trigger_index i
         JOIN automation_workflows w ON w.id = i.workflow_id
        WHERE i.trigger_type = $1 AND w.status = 'live' AND w.archived_at IS NULL`,
      [type],
    );
    return r.rows.map((x) => ({ workflowId: x.workflow_id, versionId: x.version_id }));
  }

  async hasSubscriber(db: Db, type: string): Promise<boolean> {
    const r = await db.query(
      `SELECT 1 FROM automation_trigger_index i JOIN automation_workflows w ON w.id = i.workflow_id
        WHERE i.trigger_type = $1 AND w.status = 'live' AND w.archived_at IS NULL LIMIT 1`,
      [type],
    );
    return (r.rowCount ?? 0) > 0;
  }

  // ---------------------------------------------------------------- webhook tokens

  async insertToken(db: Db, p: { workflowId: string; label: string; tokenHash: string }): Promise<string> {
    const r = await db.query<{ id: string }>(
      'INSERT INTO automation_webhook_tokens (workflow_id, label, token_hash) VALUES ($1,$2,$3) RETURNING id',
      [p.workflowId, p.label, p.tokenHash],
    );
    return r.rows[0]!.id;
  }

  async tokenWorkflow(db: Db, tokenHash: string): Promise<{ workflowId: string; tokenId: string; enabled: boolean } | null> {
    const r = await db.query(
      `SELECT t.id AS token_id, t.workflow_id, w.status, w.archived_at
         FROM automation_webhook_tokens t JOIN automation_workflows w ON w.id = t.workflow_id
        WHERE t.token_hash = $1 AND t.revoked_at IS NULL`,
      [tokenHash],
    );
    const row = r.rows[0];
    if (!row) return null;
    return { workflowId: row.workflow_id as string, tokenId: row.token_id as string, enabled: row.status === 'live' && row.archived_at === null };
  }

  async touchToken(db: Db, tokenId: string): Promise<void> {
    await db.query('UPDATE automation_webhook_tokens SET last_used_at = now() WHERE id = $1', [tokenId]);
  }

  async tokens(db: Db, workflowId: string): Promise<{ id: string; label: string; createdAt: Date; lastUsedAt: Date | null; revokedAt: Date | null }[]> {
    const r = await db.query(
      'SELECT id, label, created_at, last_used_at, revoked_at FROM automation_webhook_tokens WHERE workflow_id = $1 ORDER BY created_at DESC',
      [workflowId],
    );
    return r.rows.map((x) => ({
      id: x.id as string,
      label: x.label as string,
      createdAt: x.created_at as Date,
      lastUsedAt: (x.last_used_at as Date | null) ?? null,
      revokedAt: (x.revoked_at as Date | null) ?? null,
    }));
  }

  async revokeToken(db: Db, workflowId: string, tokenId: string): Promise<boolean> {
    const r = await db.query('UPDATE automation_webhook_tokens SET revoked_at = now() WHERE id = $1 AND workflow_id = $2 AND revoked_at IS NULL', [tokenId, workflowId]);
    return (r.rowCount ?? 0) > 0;
  }

  /** Writes what one event became for one workflow. A second pass over the same event is a no-op. */
  async recordDelivery(
    db: Db,
    p: { eventId: string; workflowId: string; outcome: 'run' | 'filtered' | 'failed'; reasonCode: AutomationReason | null; runId: string | null },
  ): Promise<boolean> {
    const r = await db.query(
      `INSERT INTO automation_event_deliveries (event_id, workflow_id, outcome, reason_code, run_id)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT (event_id, workflow_id) DO NOTHING`,
      [p.eventId, p.workflowId, p.outcome, p.reasonCode, p.runId],
    );
    return (r.rowCount ?? 0) > 0;
  }

  async deliveriesOfWorkflow(
    db: Db,
    workflowId: string,
    limit: number,
  ): Promise<{ eventId: string; type: string; outcome: string; reasonCode: string | null; runId: string | null; at: Date }[]> {
    const r = await db.query(
      `SELECT d.event_id, e.type, d.outcome, d.reason_code, d.run_id, d.created_at
         FROM automation_event_deliveries d JOIN automation_events e ON e.id = d.event_id
        WHERE d.workflow_id = $1 ORDER BY d.created_at DESC LIMIT $2`,
      [workflowId, limit],
    );
    return r.rows.map((x) => ({
      eventId: x.event_id as string,
      type: x.type as string,
      outcome: x.outcome as string,
      reasonCode: (x.reason_code as string | null) ?? null,
      runId: (x.run_id as string | null) ?? null,
      at: x.created_at as Date,
    }));
  }

  /** How each workflow has been doing lately, for the list: runs and dead steps in the last day. */
  async workflowStats(db: Db, ids: readonly string[]): Promise<Map<string, { runs24h: number; failed24h: number; deadSteps: number; lastRunAt: Date | null; lastRunStatus: string | null }>> {
    const out = new Map<string, { runs24h: number; failed24h: number; deadSteps: number; lastRunAt: Date | null; lastRunStatus: string | null }>();
    if (ids.length === 0) return out;
    const r = await db.query(
      `SELECT w.id,
              (SELECT count(*)::int FROM automation_runs r WHERE r.workflow_id = w.id AND r.created_at > now() - interval '24 hours') AS runs_24h,
              (SELECT count(*)::int FROM automation_runs r WHERE r.workflow_id = w.id AND r.status = 'failed' AND r.created_at > now() - interval '24 hours') AS failed_24h,
              (SELECT count(*)::int FROM automation_steps s JOIN automation_runs r ON r.id = s.run_id WHERE r.workflow_id = w.id AND s.status = 'dead') AS dead_steps,
              (SELECT max(r.created_at) FROM automation_runs r WHERE r.workflow_id = w.id) AS last_run_at,
              (SELECT r.status FROM automation_runs r WHERE r.workflow_id = w.id ORDER BY r.created_at DESC LIMIT 1) AS last_run_status
         FROM automation_workflows w WHERE w.id = ANY($1::uuid[])`,
      [ids],
    );
    for (const row of r.rows) {
      out.set(row.id as string, {
        runs24h: row.runs_24h as number,
        failed24h: row.failed_24h as number,
        deadSteps: row.dead_steps as number,
        lastRunAt: (row.last_run_at as Date | null) ?? null,
        lastRunStatus: (row.last_run_status as string | null) ?? null,
      });
    }
    return out;
  }

  // ---------------------------------------------------------------- overview

  async overview(db: Db): Promise<{ workflows: number; live: number; runs24h: number; failed24h: number; deadSteps: number }> {
    const r = await db.query(
      `SELECT
         (SELECT count(*)::int FROM automation_workflows WHERE archived_at IS NULL) AS workflows,
         (SELECT count(*)::int FROM automation_workflows WHERE status = 'live' AND archived_at IS NULL) AS live,
         (SELECT count(*)::int FROM automation_runs WHERE created_at > now() - interval '24 hours') AS runs_24h,
         (SELECT count(*)::int FROM automation_runs WHERE status = 'failed' AND created_at > now() - interval '24 hours') AS failed_24h,
         (SELECT count(*)::int FROM automation_steps WHERE status = 'dead') AS dead_steps`,
    );
    const row = r.rows[0]!;
    return {
      workflows: row.workflows as number,
      live: row.live as number,
      runs24h: row.runs_24h as number,
      failed24h: row.failed_24h as number,
      deadSteps: row.dead_steps as number,
    };
  }
}
