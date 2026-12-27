import type { Db } from '../../db/pool.js';
import { mapWorkflow, workflowColumns } from '../automation-rows.js';
import { AutomationWorkflowRepository } from './part_0.js';

const __proto_AutomationWorkflowRepository_deliveriesOfWorkflow: AutomationWorkflowRepository['deliveriesOfWorkflow'] = async function(this: AutomationWorkflowRepository, db: Db, workflowId: string, limit: number) {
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
  };
try { AutomationWorkflowRepository.prototype.deliveriesOfWorkflow = __proto_AutomationWorkflowRepository_deliveriesOfWorkflow; } catch { queueMicrotask(() => { AutomationWorkflowRepository.prototype.deliveriesOfWorkflow = __proto_AutomationWorkflowRepository_deliveriesOfWorkflow; }); }

const __proto_AutomationWorkflowRepository_overview: AutomationWorkflowRepository['overview'] = async function(this: AutomationWorkflowRepository, db: Db) {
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
  };
try { AutomationWorkflowRepository.prototype.overview = __proto_AutomationWorkflowRepository_overview; } catch { queueMicrotask(() => { AutomationWorkflowRepository.prototype.overview = __proto_AutomationWorkflowRepository_overview; }); }

const __proto_AutomationWorkflowRepository_updateWorkflow: AutomationWorkflowRepository['updateWorkflow'] = async function(this: AutomationWorkflowRepository, db: Db, id: string, p: { nameEn?: string; nameAr?: string; siteId?: string | null; ownerUserId?: string; actingUserId?: string }) {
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
  };
try { AutomationWorkflowRepository.prototype.updateWorkflow = __proto_AutomationWorkflowRepository_updateWorkflow; } catch { queueMicrotask(() => { AutomationWorkflowRepository.prototype.updateWorkflow = __proto_AutomationWorkflowRepository_updateWorkflow; }); }

const __proto_AutomationWorkflowRepository_tokens: AutomationWorkflowRepository['tokens'] = async function(this: AutomationWorkflowRepository, db: Db, workflowId: string) {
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
  };
try { AutomationWorkflowRepository.prototype.tokens = __proto_AutomationWorkflowRepository_tokens; } catch { queueMicrotask(() => { AutomationWorkflowRepository.prototype.tokens = __proto_AutomationWorkflowRepository_tokens; }); }

const __proto_AutomationWorkflowRepository_insertWorkflow: AutomationWorkflowRepository['insertWorkflow'] = async function(this: AutomationWorkflowRepository, db: Db, p: { nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string; createdBy: string }) {
    const r = await db.query(
      `INSERT INTO automation_workflows (name_en, name_ar, site_id, owner_user_id, acting_user_id, created_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${workflowColumns}`,
      [p.nameEn, p.nameAr, p.siteId, p.ownerUserId, p.actingUserId, p.createdBy],
    );
    return mapWorkflow(r.rows[0]!);
  };
try { AutomationWorkflowRepository.prototype.insertWorkflow = __proto_AutomationWorkflowRepository_insertWorkflow; } catch { queueMicrotask(() => { AutomationWorkflowRepository.prototype.insertWorkflow = __proto_AutomationWorkflowRepository_insertWorkflow; }); }
