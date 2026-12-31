import type pg from 'pg';
import type { WorkflowDefinition } from '../domain/workflow.js';
import type { DocumentRepository, DocumentRow } from '../infrastructure/repositories/document-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';

/** A paper that has just been sent for approval. */
export interface NewPaper {
  doc: DocumentRow;
  wf: WorkflowDefinition;
  typeCode: string;
  /**
   * The stage the paper starts at: its holders are already asked to act, so they are not told again.
   * Null when the paper passed its chain at submission, so nobody is waiting on a stage.
   */
  firstStepNo: number | null;
}

/**
 * The "everyone concerned" notices: a paper that starts its route, and a cycle that is added to the
 * product. Both are announced through the normal notification table, so preferences, mutes, factory
 * scope and live updates all apply exactly as they do to every other notice.
 */
export class CreationNoticeService {
  constructor(
    private readonly docs: DocumentRepository,
    private readonly users: UserRepository,
    private readonly notifications: NotificationRepository,
  ) {}

  /**
   * Everyone on the paper's route is told the paper exists, except the writer, anyone who already
   * approved a stage of it, and the people the paper is waiting on right now (they get their own
   * "waiting for your action" notice).
   */
  async paperCreated(tx: pg.PoolClient, paper: NewPaper): Promise<number> {
    const { doc, wf } = paper;
    const departmentManagerId = await this.docs.departmentManagerId(tx, doc.departmentId);
    const priorApprovers = new Set(await this.docs.priorApproverIds(tx, doc.id, doc.revision));
    const waitingOn = new Set<string>();
    const concerned = new Set<string>();
    for (const step of wf.steps) {
      const holders = step.assigneeUserId
        ? [step.assigneeUserId]
        : step.resolver === 'creator_department_manager'
          ? departmentManagerId ? [departmentManagerId] : []
          : step.roleCode ? await this.users.listByRoleAtSite(tx, step.roleCode, doc.siteId) : [];
      for (const id of holders) {
        if (paper.firstStepNo !== null && step.stepNo === paper.firstStepNo) waitingOn.add(id);
        else concerned.add(id);
      }
    }
    const recipients = [...concerned].filter((id) => id !== doc.creatorId && !priorApprovers.has(id) && !waitingOn.has(id));
    await this.notifications.insertMany(
      tx,
      recipients.map((userId) => ({
        userId,
        documentId: doc.id,
        event: 'document_created',
        payload: { typeCode: paper.typeCode, number: doc.number, steps: wf.steps.length },
      })),
    );
    return recipients.length;
  }

  /**
   * A new cycle is announced to everyone who holds one of its roles, in every factory, plus the
   * top approvers who own the cycle definitions. Nobody is asked to act: the notice is how the
   * people whose work changes learn that it changed.
   */
  async cycleCreated(tx: pg.PoolClient, cycle: { code: string; name: string; steps: readonly { roleCode: string | null; assigneeUserId?: string | null }[] }): Promise<number> {
    const roleCodes = [...new Set(cycle.steps.map((s) => s.roleCode).filter((c): c is string => c !== null))];
    const namedPeople = [...new Set(cycle.steps.map((s) => s.assigneeUserId).filter((id): id is string => Boolean(id)))];
    const r = await tx.query<{ id: string }>(
      `SELECT DISTINCT u.id FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
       WHERE u.status = 'active' AND ((r.active AND (r.code = ANY($1::text[]) OR r.top_approver)) OR u.id = ANY($2::uuid[]))`,
      [roleCodes, namedPeople],
    );
    const recipients = r.rows.map((x) => x.id);
    await this.notifications.insertMany(
      tx,
      recipients.map((userId) => ({
        userId,
        documentId: null,
        event: 'cycle_created',
        payload: { code: cycle.code, name: cycle.name, steps: cycle.steps.length },
      })),
    );
    return recipients.length;
  }
}
