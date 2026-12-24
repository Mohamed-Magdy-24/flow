import type pg from 'pg';
import { conflict, invalid } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import { holdsPaperRight, PAPER_PERMISSION } from '../domain/paper-permissions.js';
import { MAX_SUBFLOW_DEPTH, subflowDepthAllowed, subflowOutcome, subflowTypeCode } from '../domain/subflow.js';
import type { WorkflowDefinition, WorkflowStep } from '../domain/workflow.js';
import type { DocumentRow } from '../infrastructure/repositories/document-repository.js';
import { DocumentCore } from './document-core.js';

type Tx = pg.PoolClient;

/**
 * The subflow runtime, shared by the lifecycle and the actor actions: a paper that arrives at a
 * subflow stage raises a linked paper of the type the node invokes and waits there, and that
 * linked paper's outcome routes the waiting paper down the node's true or false side. Both halves
 * run inside the caller's transaction, so a decision and the paper it raises — or the parent it
 * releases — are never half-written.
 */
export abstract class DocumentSubflowCore extends DocumentCore {
  /** A subflow stage is decided by its linked paper, never by a person acting on the stage. */
  protected guardSubflowStep(step: WorkflowStep): void {
    if (step.actionKind === 'subflow') {
      throw conflict('This stage waits on a linked paper of another type. It moves when that paper finishes, not by a decision here.', {
        step: 'subflow_waiting',
      });
    }
  }

  /**
   * Raises the linked paper for a paper that has just landed on a subflow stage. The child
   * belongs to the same writer and factory as the parent, starts as their draft carrying every
   * field the two types share, and takes its own number at birth — the dependent-paper machinery,
   * with the link marked as the wait it is. Creation respects the writer's own rights: a cycle
   * may not raise a paper its writer could not raise themselves.
   */
  protected async enterSubflow(tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, actorId: string): Promise<boolean> {
    const step = wf.steps.find((s) => s.stepNo === doc.currentStep);
    if (!step || step.actionKind !== 'subflow') return false;
    const node = await tx.query<{ id: string; label: string; config: Record<string, unknown> }>(
      "SELECT id, label, config FROM cycle_nodes WHERE workflow_id = $1 AND step_no = $2 AND kind = 'subflow'",
      [doc.workflowId, step.stepNo],
    );
    const nodeRow = node.rows[0];
    const typeCode = nodeRow ? subflowTypeCode(nodeRow.config) : null;
    if (!nodeRow || !typeCode) {
      throw invalid(
        `Stage ${step.stepNo} invokes another paper but names no document type. A GM or CFO can fix the cycle, then the stage moves.`,
        { subflow: 'no_type', stage: String(step.stepNo) },
      );
    }
    // Already waiting on a linked paper for this stage: one wait, one child.
    const waiting = await tx.query(
      "SELECT 1 FROM document_links WHERE parent_document_id = $1 AND node_id = $2 AND kind = 'subflow' AND resolved_at IS NULL",
      [doc.id, nodeRow.id],
    );
    if ((waiting.rowCount ?? 0) > 0) return true;
    const type = await this.docs.findTypeByCode(tx, typeCode);
    if (!type) {
      throw invalid(
        `Stage ${step.stepNo} invokes a ${typeCode} paper, and no enabled document type carries that code. A GM or CFO can fix the cycle, then the stage moves.`,
        { subflow: 'unknown_type', stage: String(step.stepNo) },
      );
    }
    if (type.workflowId === doc.workflowId) {
      throw invalid(`Stage ${step.stepNo} invokes its own cycle (${typeCode}), which can never finish. A GM or CFO can fix the cycle, then the stage moves.`, {
        subflow: 'self_reference',
        stage: String(step.stepNo),
      });
    }
    const ancestors = await this.subflowAncestors(tx, doc.id);
    if (!subflowDepthAllowed(ancestors)) {
      throw invalid(
        `Stage ${step.stepNo} would nest linked papers more than ${MAX_SUBFLOW_DEPTH} deep. A GM or CFO can fix the cycle, then the stage moves.`,
        { subflow: 'too_deep', stage: String(step.stepNo) },
      );
    }
    const creator = await this.users.loadPrincipal(tx, doc.creatorId);
    if (
      !creator ||
      !creator.siteIds.includes(doc.siteId) ||
      !this.creatable(creator, type) ||
      !can(creator, 'documents.create', doc.siteId) ||
      !holdsPaperRight(creator, PAPER_PERMISSION.create, doc.siteId)
    ) {
      throw invalid(
        `Stage ${step.stepNo} invokes a ${typeCode} paper, and this paper's writer cannot create that type in this factory. Grant it to them, or a GM or CFO can fix the cycle, then the stage moves.`,
        { subflow: 'creator_cannot_create', stage: String(step.stepNo), typeCode },
      );
    }
    const childFields = new Set(type.formSchema.fields.filter((f) => f.reference !== true).map((f) => f.key));
    const inherited = Object.fromEntries(Object.entries(doc.payload ?? {}).filter(([key]) => childFields.has(key)));
    const child = await this.docs.insertDraft(tx, {
      type,
      siteId: doc.siteId,
      departmentId: doc.departmentId,
      creatorId: doc.creatorId,
      amount: type.formSchema.amountRequired ? doc.amount : null,
      currency: type.formSchema.amountRequired ? doc.currency : null,
      summary: doc.summary,
      payload: inherited,
    });
    const siteCode = await this.docs.siteCode(tx, doc.siteId);
    const number = await this.docs.issueNumber(tx, type, doc.siteId, siteCode, new Date().getUTCFullYear());
    await this.docs.setNumber(tx, child.id, number);
    if (this.referenceValues) {
      await this.referenceValues.inheritFromParent(
        tx,
        doc.id,
        child.id,
        type.formSchema.fields.filter((f) => f.reference === true).map((f) => f.key),
      );
    }
    await tx.query(
      `INSERT INTO document_links (parent_document_id, child_document_id, node_id, required, created_by, kind, parent_step_no, parent_revision)
       VALUES ($1,$2,$3,false,$4,'subflow',$5,$6)`,
      [doc.id, child.id, nodeRow.id, actorId, step.stepNo, doc.revision],
    );
    await this.notifications.insertMany(tx, [
      {
        userId: doc.creatorId,
        documentId: child.id,
        event: 'paper_spawned',
        payload: { typeCode: type.code, number, parentNumber: doc.number, subflow: true },
      },
    ]);
    await this.docs.logHandover(tx, { documentId: doc.id, stepNo: step.stepNo, kind: 'subflow_start', actorId, reason: `${type.code} ${number}` });
    await this.audit.append(tx, {
      actorId,
      entity: 'document',
      entityId: child.id,
      action: 'spawned_from_parent',
      before: null,
      after: { parentId: doc.id, number, subflow: true, step: step.stepNo },
    });
    await this.audit.append(tx, {
      actorId,
      entity: 'document',
      entityId: doc.id,
      action: 'subflow_started',
      before: { step: step.stepNo },
      after: { childId: child.id, typeCode: type.code, number, step: step.stepNo },
    });
    return true;
  }

  /** How many waiting papers this paper is nested inside, through subflow links alone. */
  private async subflowAncestors(tx: Tx, documentId: string): Promise<number> {
    const r = await tx.query<{ n: number }>(
      `WITH RECURSIVE chain(id, depth) AS (
         SELECT parent_document_id, 1 FROM document_links WHERE child_document_id = $1 AND kind = 'subflow'
         UNION ALL
         SELECT l.parent_document_id, c.depth + 1 FROM document_links l JOIN chain c ON l.child_document_id = c.id
          WHERE l.kind = 'subflow' AND c.depth < $2
       )
       SELECT COALESCE(max(depth), 0)::int AS n FROM chain`,
      [documentId, MAX_SUBFLOW_DEPTH + 1],
    );
    return r.rows[0]?.n ?? 0;
  }

  /**
   * A linked paper has finished, one way or the other: the waiting parent leaves its subflow
   * stage down the side the outcome chose. The link is consumed in the same transaction, so a
   * later outcome of the same child — paid after approved, withdrawn after returned — finds
   * nothing waiting and moves nothing. A parent that is no longer waiting where the link left
   * it (cancelled meanwhile) is recorded as orphaned, never moved.
   */
  protected async resolveSubflowParent(tx: Tx, child: DocumentRow, actorId: string): Promise<void> {
    const outcome = subflowOutcome(child.status);
    if (!outcome) return;
    const link = await tx.query<{ id: string; parent_document_id: string; parent_step_no: number | null; parent_revision: number | null }>(
      "SELECT id, parent_document_id, parent_step_no, parent_revision FROM document_links WHERE child_document_id = $1 AND kind = 'subflow' AND resolved_at IS NULL FOR UPDATE",
      [child.id],
    );
    const row = link.rows[0];
    if (!row) return;
    const parent = await this.docs.lock(tx, row.parent_document_id);
    if (!parent) return;
    const consumed = await tx.query(
      'UPDATE document_links SET resolved_branch = $2, resolved_at = now() WHERE id = $1 AND resolved_at IS NULL',
      [row.id, outcome],
    );
    if ((consumed.rowCount ?? 0) === 0) return;
    const childType = await this.typeById(tx, child.docTypeId);
    if (parent.status !== 'IN_REVIEW' || parent.currentStep !== row.parent_step_no || parent.revision !== row.parent_revision) {
      await this.audit.append(tx, {
        actorId,
        entity: 'document',
        entityId: parent.id,
        action: 'subflow_orphaned',
        before: { status: parent.status, step: parent.currentStep },
        after: { childId: child.id, outcome },
      });
      return;
    }
    const stepNo = row.parent_step_no!;
    const wf = await this.docs.loadWorkflow(tx, parent.workflowId);
    const { next } = await this.nextStage(tx, parent, wf, stepNo, outcome);
    const status = next ? 'IN_REVIEW' : wf.terminalState;
    // The stage the outcome lands on must have someone to hold it, the same refusal an approval
    // landing there would meet, rather than filing the parent where nobody can move it.
    await this.assertStageHasHolder(tx, { ...parent, revision: parent.revision }, wf, status, next?.stepNo ?? null);
    const closed = await this.docs.closeStepInstance(tx, {
      documentId: parent.id,
      stepNo,
      revision: parent.revision,
      assigneeId: actorId,
      decision: outcome === 'true' ? 'approved' : 'returned',
      comment: `${childType.code} ${child.number ?? ''} ${outcome === 'true' ? 'completed' : 'did not complete'}`.trim(),
      branchSide: outcome,
    });
    if (!closed) {
      throw conflict('The waiting stage is not open on the parent paper, so the linked outcome was not recorded. Reload the paper and decide it again.', {
        step: 'not_open',
      });
    }
    await this.docs.applyTransition(tx, parent.id, {
      status,
      currentStep: next?.stepNo ?? null,
      revision: parent.revision,
      handoverKind: 'approve',
      fromStep: stepNo,
    });
    await this.deadlines.closeStep(tx, { documentId: parent.id, revision: parent.revision, stepNo, outcome: 'met' });
    await this.docs.logHandover(tx, {
      documentId: parent.id,
      stepNo,
      kind: outcome === 'true' ? 'subflow_true' : 'subflow_false',
      actorId,
      reason: `${childType.code} ${child.number ?? ''}`.trim(),
    });
    await this.audit.append(tx, {
      actorId,
      entity: 'document',
      entityId: parent.id,
      action: 'subflow_resolved',
      before: { step: stepNo },
      after: { childId: child.id, outcome, status, step: next?.stepNo ?? null },
    });
    const moved: DocumentRow = { ...parent, status, currentStep: next?.stepNo ?? null };
    if (next) {
      await this.docs.openStepInstance(tx, parent.id, next.stepNo, parent.revision);
      const stepDueAt = await this.openStepDeadline(
        tx,
        { documentId: parent.id, revision: parent.revision, workflowId: parent.workflowId },
        next.stepNo,
      );
      const parentType = await this.typeById(tx, parent.docTypeId);
      await this.notifyStepHolders(tx, moved, wf, next.stepNo, parentType.code, stepDueAt ? { dueAt: stepDueAt.toISOString() } : {});
      // One subflow can lead straight into another; the chain raises its next linked paper now.
      if (next.actionKind === 'subflow') await this.enterSubflow(tx, moved, wf, actorId);
    } else {
      const parentType = await this.typeById(tx, parent.docTypeId);
      await this.notifyCreator(tx, parent, status === 'APPROVED' ? 'approved' : 'at_purchasing', parentType.code);
    }
    await this.emitAutomation(tx, {
      type: 'paper_status',
      documentId: parent.id,
      siteId: parent.siteId,
      actorId,
      paper: this.automationSnapshot(moved, null),
      trigger: { fromStatus: parent.status, toStatus: status, step: next?.stepNo ?? null, actorId },
      dedupeKey: `paper_status:${parent.id}:${parent.revision}:${status}:${stepNo}:${outcome}`,
    });
  }
}
