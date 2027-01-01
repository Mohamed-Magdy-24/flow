import type pg from 'pg';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';

export interface OpenStep {
  document_id: string;
  step_no: number;
  revision: number;
  hours: string;
}

/**
 * The managers above the people holding this stage, nearest first: the
 * manager of a holder's department, the paper's department manager, the
 * factory managers at its site, then the top approvers. The creator, anyone
 * who already decided this revision, a quorum seat that already voted, and
 * the holders themselves are never their own escalation.
 */
export async function managerLevels(
  users: UserRepository,
  tx: pg.PoolClient,
  row: OpenStep,
  siteId: string,
  creatorId: string,
  holderIds: string[],
): Promise<string[][]> {
  const excluded = await tx.query<{ id: string }>(
    `SELECT assignee_id AS id FROM step_instances
      WHERE document_id = $1 AND revision = $2 AND decision = 'approved' AND assignee_id IS NOT NULL
     UNION
     SELECT approver_id FROM step_approvals WHERE document_id = $1 AND revision = $2 AND step_no = $3
     UNION
     SELECT authority_id FROM step_approvals WHERE document_id = $1 AND revision = $2 AND step_no = $3`,
    [row.document_id, row.revision, row.step_no],
  );
  const skip = new Set([creatorId, ...holderIds, ...excluded.rows.map((r) => r.id)]);
  const levels: string[][] = [];
  const seen = new Set<string>();
  const add = (ids: string[]) => {
    const level = ids.filter((id) => !skip.has(id) && !seen.has(id));
    for (const id of level) seen.add(id);
    if (level.length > 0) levels.push(level);
  };
  if (holderIds.length > 0) {
    const dept = await tx.query<{ manager_user_id: string }>(
      `SELECT DISTINCT dep.manager_user_id
         FROM users u JOIN departments dep ON dep.id = u.department_id
         JOIN users m ON m.id = dep.manager_user_id AND m.status = 'active'
        WHERE u.id = ANY($1::uuid[]) AND dep.manager_user_id IS NOT NULL`,
      [holderIds],
    );
    add(dept.rows.map((r) => r.manager_user_id));
  }
  const paperDept = await tx.query<{ manager_user_id: string | null }>(
    `SELECT dep.manager_user_id FROM documents d
       LEFT JOIN departments dep ON dep.id = d.department_id
       LEFT JOIN users m ON m.id = dep.manager_user_id AND m.status = 'active'
      WHERE d.id = $1 AND m.id IS NOT NULL`,
    [row.document_id],
  );
  add(paperDept.rows.map((r) => r.manager_user_id).filter((id): id is string => id !== null));
  add(await users.listByRoleAtSite(tx, 'factory_manager', siteId));
  add(await users.listTopApprovers(tx));
  return levels;
}

/**
 * Hands the stuck stage to an active deputy of a holder when one exists
 * (#14), otherwise to the nearest manager through a delegation scoped to
 * this paper and valid for another escalation window. The stage is then
 * assigned to that person by name, which is what makes it a transfer
 * rather than one more person who could act.
 */
export async function transferStage(
  deps: { notifications: NotificationRepository; audit: AuditRepository },
  tx: pg.PoolClient,
  row: OpenStep,
  hours: number,
  escalateAfterHours: number,
  info: { doc: { id: string; docTypeId: string; creatorId: string }; typeCode: string; holderIds: string[] },
  managers: string[],
): Promise<boolean> {
  if (info.holderIds.length === 0) return false;
  const deputy = await tx.query<{ delegator_id: string; delegate_id: string }>(
    `SELECT delegator_id, delegate_id FROM delegations
      WHERE delegator_id = ANY($1::uuid[]) AND accepted_at IS NOT NULL AND declined_at IS NULL AND starts_at <= now() AND ends_at > now()
        AND (doc_type_ids IS NULL OR $2 = ANY(doc_type_ids))
        AND (document_id IS NULL OR document_id = $3)
        AND delegate_id <> $4
      ORDER BY created_at LIMIT 1`,
    [info.holderIds, info.doc.docTypeId, row.document_id, info.doc.creatorId],
  );
  const viaDeputy = deputy.rows[0];
  const targetId = viaDeputy?.delegate_id ?? managers[0];
  if (!targetId) return false;
  const ins = await tx.query(
    `INSERT INTO step_alerts (document_id, step_no, revision, kind) VALUES ($1, $2, $3, 'transfer') ON CONFLICT DO NOTHING`,
    [row.document_id, row.step_no, row.revision],
  );
  if (ins.rowCount === 0) return false;

  let delegationId: string | null = null;
  if (!viaDeputy) {
    // The seat transferred from is a holder in their own right, not someone
    // who only holds the stage as another person's deputy.
    const deputies = await tx.query<{ delegate_id: string }>(
      `SELECT delegate_id FROM delegations
        WHERE delegate_id = ANY($1::uuid[]) AND accepted_at IS NOT NULL AND declined_at IS NULL AND starts_at <= now() AND ends_at > now()
          AND (document_id IS NULL OR document_id = $2)`,
      [info.holderIds, row.document_id],
    );
    const deputyIds = new Set(deputies.rows.map((r) => r.delegate_id));
    const delegatorId = info.holderIds.find((id) => !deputyIds.has(id)) ?? info.holderIds[0]!;
    const made = await tx.query<{ id: string }>(
      // An automatic transfer is the system's, not a person's: it is in force at once, with no one to accept it.
      `INSERT INTO delegations (delegator_id, delegate_id, starts_at, ends_at, doc_type_ids, created_by, document_id, origin, accepted_at)
       VALUES ($1, $2, now(), now() + ($3::float8 * interval '1 hour'), ARRAY[$4]::uuid[], $1, $5, 'escalation', now())
       RETURNING id`,
      [delegatorId, targetId, escalateAfterHours, info.doc.docTypeId, row.document_id],
    );
    delegationId = made.rows[0]!.id;
  }
  const moved = await tx.query(
    `UPDATE step_instances SET assignee_id = $4
      WHERE document_id = $1 AND step_no = $2 AND revision = $3 AND decided_at IS NULL`,
    [row.document_id, row.step_no, row.revision, targetId],
  );
  if ((moved.rowCount ?? 0) === 0) return false;
  await deps.notifications.insertMany(tx, [
    {
      userId: targetId,
      documentId: info.doc.id,
      event: 'document_reassigned',
      payload: { typeCode: info.typeCode, step: row.step_no, hours, escalation: true },
    },
  ]);
  await deps.audit.append(tx, {
    actorId: null,
    entity: 'document',
    entityId: info.doc.id,
    action: 'transfer',
    before: { step: row.step_no, holderIds: info.holderIds },
    after: {
      step: row.step_no,
      hours,
      toUserId: targetId,
      via: viaDeputy ? 'deputy' : 'manager',
      ...(delegationId ? { delegationId } : {}),
    },
  });
  return true;
}
