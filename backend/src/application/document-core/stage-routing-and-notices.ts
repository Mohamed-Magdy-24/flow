import type pg from 'pg';
import { AppError, conflict } from '../../shared/errors.js';
import { canActOnBehalf, canActOnStep, type Principal } from '../../domain/authorization.js';
import { stageDecision } from '../../domain/capabilities.js';
import type { WorkflowDefinition, WorkflowStep } from '../../domain/workflow.js';
import { chooseNextStage } from '../cycle-branch.js';
import type { DocumentRow } from '../../infrastructure/repositories/document-repository.js';
import { dueAt } from '../../domain/deadline.js';
import { stageNoticePayload } from '../../domain/paper-progress.js';
import { runWithProblemNotice } from './problem-notice.js';
import { idempotencyRequestHash, isIdempotencyClaimConflict } from '../../domain/idempotency.js';
import { DocumentCore } from './document-core.js';
import type { IdempotentRequest, Tx } from './authority-and-payload.js';

export const __DocumentCore_runIdempotentAction: DocumentCore['runIdempotentAction'] = async function(this: DocumentCore, p: Principal, documentId: string, idem: IdempotentRequest | null | undefined, body: unknown, work: (tx: Tx) => Promise<void>) {
    // A refusal about the paper itself reaches the person who raised it, named, after the action's own
    // transaction has rolled back (his cycle cases: never silence, never a generic error).
    const who = { documentId, actorId: p.id };
    if (!idem) {
      await runWithProblemNotice(this.pool, this.notifications, who, work);
      return false;
    }
    const requestHash = idempotencyRequestHash(idem.method, idem.path, body);
    const replay = async (): Promise<boolean> => {
      const stored = await this.idempotency.find(this.pool, p.id, idem.key);
      if (!stored) return false;
      if (stored.requestHash !== requestHash) {
        throw conflict('This Idempotency-Key was already used for a different request. Send a new key for a new action.', {
          idempotencyKey: 'reused_with_different_request',
        });
      }
      return true;
    };
    if (await replay()) return true;
    try {
      await runWithProblemNotice(this.pool, this.notifications, who, async (tx) => {
        await this.idempotency.claim(tx, { userId: p.id, key: idem.key, method: idem.method, path: idem.path, requestHash });
        await work(tx);
        await this.idempotency.complete(tx, { userId: p.id, key: idem.key, responseStatus: 204, responseBody: {}, documentId });
      });
      return false;
    } catch (err) {
      if (isIdempotencyClaimConflict(err) && (await replay())) return true;
      throw err;
    }
  };

export const __DocumentCore_stepAuthority: DocumentCore['stepAuthority'] = async function(this: DocumentCore, tx: Tx, p: Principal, doc: DocumentRow, step: WorkflowStep, options: { ignoreAssignee?: boolean } = {}) {
    const base = await this.stepContext(tx, doc);
    const ctx = options.ignoreAssignee ? { ...base, assigneeId: null } : base;
    if (canActOnStep(p, step, ctx)) return null;
    const delegatorIds = await this.delegations.activeDelegatorIds(tx, p.id, doc.docTypeId, doc.id);
    if (delegatorIds.length === 0) {
      // The refusal names the rule that decided it, so the person is told why rather than that they are not.
      const decision = step.id
        ? stageDecision(p, 'documents.approve', step.id, { ...ctx.paper, siteId: ctx.siteId, creatorId: ctx.creatorId })
        : null;
      throw new AppError('forbidden', 'You cannot act on this step', { step: 'not_yours' }, decision?.decidedBy?.code ?? undefined);
    }
    const delegators: Principal[] = [];
    for (const id of delegatorIds) {
      const dp = await this.users.loadPrincipal(tx, id);
      if (dp) delegators.push(dp);
    }
    const onBehalfOf = canActOnBehalf(p, delegators, step, ctx);
    if (!onBehalfOf) throw new AppError('forbidden', 'You cannot act on this step', { step: 'not_yours' });
    return onBehalfOf;
  };

export const __DocumentCore_assertRouteCanBeHeld: DocumentCore['assertRouteCanBeHeld'] = async function(this: DocumentCore, tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, fromStepNo: number) {
    // A worklist, not a line: a subflow stage continues down either of its sides depending on
    // the linked paper, so both sides are checked before this paper is accepted into the route.
    const seen = new Set<number>();
    const queue: number[] = [fromStepNo];
    while (queue.length > 0) {
      const stepNo = queue.shift()!;
      if (seen.has(stepNo)) continue;
      seen.add(stepNo);
      await this.assertStageHasHolder(tx, doc, wf, 'IN_REVIEW', stepNo);
      const step = wf.steps.find((s) => s.stepNo === stepNo);
      if (!step) continue;
      if (step.actionKind === 'subflow') {
        for (const side of ['true', 'false'] as const) {
          const next = (await this.nextStage(tx, doc, wf, step.stepNo, side)).next;
          if (next) queue.push(next.stepNo);
        }
      } else {
        const next = (await this.nextStage(tx, doc, wf, step.stepNo)).next;
        if (next) queue.push(next.stepNo);
      }
    }
  };

export const __DocumentCore_nextStage: DocumentCore['nextStage'] = async function(this: DocumentCore, tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, stepNo: number, branchOverride?: 'true' | 'false') {
    const branch = await chooseNextStage(tx, {
      workflowId: doc.workflowId,
      stepNo,
      paper: { amount: doc.amount, payload: doc.payload },
      ...(branchOverride ? { branchOverride } : {}),
    });
    if (branch.fromCanvas) {
      // The canvas decided: its true/false side, its single connection, or the end of the cycle.
      // Never the next number, which would walk the paper through the side it did not take.
      return { next: branch.nextStep === null ? null : (wf.steps.find((s) => s.stepNo === branch.nextStep) ?? null), branch };
    }
    const current = wf.steps.find((s) => s.stepNo === stepNo);
    return { next: current ? (wf.steps.find((s) => s.stepNo === current.stepNo + 1) ?? null) : null, branch: null };
  };

export const __DocumentCore_stepContext: DocumentCore['stepContext'] = async function(this: DocumentCore, db: pg.Pool | Tx, doc: DocumentRow) {
    return {
      creatorId: doc.creatorId,
      siteId: doc.siteId,
      departmentManagerId: await this.docs.departmentManagerId(db, doc.departmentId),
      priorApproverIds: await this.docs.priorApproverIds(db, doc.id, doc.revision),
      assigneeId: doc.currentStep === null ? null : await this.docs.openStepAssignee(db, doc.id, doc.currentStep, doc.revision),
      // The paper travels with every step decision: a rule about its type or its amount has to be
      // able to decide, and a question without the paper is a question no such rule can answer.
      paper: {
        id: doc.id,
        documentTypeId: doc.docTypeId,
        departmentId: doc.departmentId,
        status: doc.status,
        amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
        stepNo: doc.currentStep ?? null,
      },
    };
  };

export const __DocumentCore_notifyStepHolders: DocumentCore['notifyStepHolders'] = async function(this: DocumentCore, tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, stepNo: number, typeCode: string, extra: {[key: string]: unknown} = {}) {
    const step = wf.steps.find((s) => s.stepNo === stepNo);
    // Nobody holds a subflow stage, so nobody is told to act on it; the writer is told about
    // the linked paper itself when it is raised.
    if (!step || step.actionKind === 'subflow') return;
    const holders = await this.stepHolderIds(tx, doc, step);
    // Smart notice (#23): the stage owner is told which paper, what it is about and
    // where it stands (stage x/y), not only that something waits for them.
    const payload = { ...stageNoticePayload({ typeCode, step: stepNo, totalSteps: wf.steps.length, number: doc.number, summary: doc.summary }), ...extra };
    await this.notifications.insertMany(
      tx,
      holders.map((userId) => ({ userId, documentId: doc.id, event: 'awaiting_action', payload })),
    );
    // His decision on the chat run-cycle: the person who raised the paper hears about every stage it
    // moves through, not only about the end. A creator who holds the stage already got the notice above.
    if (doc.creatorId && !holders.includes(doc.creatorId)) {
      // ...and who holds it now, so the notice answers the question the creator actually has.
      const named = await tx.query('SELECT full_name FROM users WHERE id = ANY($1)', [holders]);
      const holderNames = named.rows.map((row) => row.full_name as string).join(', ');
      await this.notifications.insertMany(tx, [{ userId: doc.creatorId, documentId: doc.id, event: 'stage_moved', payload: { ...payload, holderNames } }]);
    }
  };

export const __DocumentCore_automationSnapshot: DocumentCore['automationSnapshot'] = function(this: DocumentCore, doc: DocumentRow, typeCode: string | null) {
    return {
      id: doc.id,
      number: doc.number,
      typeCode,
      status: doc.status,
      step: doc.currentStep,
      amount: doc.amount,
      currency: doc.currency,
      siteId: doc.siteId,
      departmentId: doc.departmentId,
      creatorId: doc.creatorId,
      summary: doc.summary,
      fields: doc.payload ?? {},
    };
  };

export const __DocumentCore_openStepDeadline: DocumentCore['openStepDeadline'] = async function(this: DocumentCore, tx: Tx, p: { documentId: string; revision: number; workflowId: string }, stepNo: number) {
    const hours = await this.deadlines.stepAllowanceHours(tx, p.workflowId, stepNo);
    if (!hours) return null;
    const row = await this.deadlines.open(tx, {
      documentId: p.documentId,
      revision: p.revision,
      kind: 'step',
      stepNo,
      dueAt: dueAt(new Date(), hours),
    });
    return row.dueAt;
  };

export const __DocumentCore_notifyRole: DocumentCore['notifyRole'] = async function(this: DocumentCore, tx: Tx, doc: DocumentRow, role: string, event: string, typeCode: string, extra: {[key: string]: unknown} = {}) {
    const ids = await this.users.listByRoleAtSite(tx, role, doc.siteId);
    await this.notifications.insertMany(tx, ids.map((userId) => ({ userId, documentId: doc.id, event, payload: { typeCode, ...extra } })));
  };

export const __DocumentCore_openReturnDeadline: DocumentCore['openReturnDeadline'] = async function(this: DocumentCore, tx: Tx, p: { documentId: string; revision: number }) {
    const row = await this.deadlines.open(tx, {
      documentId: p.documentId,
      revision: p.revision,
      kind: 'resubmit',
      stepNo: null,
      dueAt: dueAt(new Date(), this.deadlineWindow.resubmitHours),
    });
    return row.dueAt;
  };
