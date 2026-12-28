import { DocumentStatus } from '../../domain/document-state.js';
import { __DocumentSubflowCore_enterSubflow as __delegate_DocumentSubflowCore_enterSubflow } from './subflow-entry.js';
import { conflict } from '../../shared/errors.js';
import { MAX_SUBFLOW_DEPTH, subflowOutcome } from '../../domain/subflow.js';
import type { WorkflowDefinition, WorkflowStep } from '../../domain/workflow.js';
import type { DocumentRow } from '../../infrastructure/repositories/document-repository.js';
import { DocumentCore } from '../document-core.js';
import type { Tx } from './subflow-entry.js';

export abstract class DocumentSubflowCore extends DocumentCore {
  /** A subflow stage is decided by its linked paper, never by a person acting on the stage. */
 guardSubflowStep(step: WorkflowStep): void {
    if (step.actionKind === 'subflow') {
      throw conflict('This stage waits on a linked paper of another type. It moves when that paper finishes, not by a decision here.', {
        step: 'subflow_waiting',
      });
    }
  }
 async subflowAncestors(tx: Tx, documentId: string): Promise<number> {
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
 async resolveSubflowParent(tx: Tx, child: DocumentRow, actorId: string): Promise<void> {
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
    if (parent.status !== DocumentStatus.InReview || parent.currentStep !== row.parent_step_no || parent.revision !== row.parent_revision) {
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
      await this.notifyCreator(tx, parent, status === DocumentStatus.Approved ? 'approved' : 'at_purchasing', parentType.code);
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

  enterSubflow(tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, actorId: string): Promise<boolean> { return __delegate_DocumentSubflowCore_enterSubflow.call(this, tx, doc, wf, actorId); }
}

