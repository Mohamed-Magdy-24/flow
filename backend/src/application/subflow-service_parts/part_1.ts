import type pg from 'pg';
import { invalid } from '../../shared/errors.js';
import { can } from '../../domain/capabilities.js';
import { holdsPaperRight, PAPER_PERMISSION } from '../../domain/paper-permissions.js';
import { MAX_SUBFLOW_DEPTH, subflowDepthAllowed, subflowTypeCode } from '../../domain/subflow.js';
import type { WorkflowDefinition } from '../../domain/workflow.js';
import type { DocumentRow } from '../../infrastructure/repositories/document-repository.js';
import { DocumentSubflowCore } from './part_0.js';

const __proto_DocumentSubflowCore_enterSubflow: DocumentSubflowCore['enterSubflow'] = async function(this: DocumentSubflowCore, tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, actorId: string) {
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
  };
try { DocumentSubflowCore.prototype.enterSubflow = __proto_DocumentSubflowCore_enterSubflow; } catch { queueMicrotask(() => { DocumentSubflowCore.prototype.enterSubflow = __proto_DocumentSubflowCore_enterSubflow; }); }

export type Tx = pg.PoolClient;
