import type pg from 'pg';
import { conflict, invalid } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import * as state from '../../domain/document-state.js';
import { ROLE } from '../../domain/roles.js';
import type { DocumentRow } from '../../infrastructure/repositories/document-repository.js';
import type { AutomationVia } from '../../domain/automation-policy.js';
import { toState, type IdempotentRequest } from '../document-core.js';
import { DocumentLifecycleService } from './part_0.js';

const __proto_DocumentLifecycleService_returnDocument: DocumentLifecycleService['returnDocument'] = async function(this: DocumentLifecycleService, p: Principal, id: string, version: number, comment: string, to?: 'creator' | 'accounts_admin', via?: AutomationVia, idem?: IdempotentRequest | null) {
    const clean = state.validateReturnComment(comment);
    return this.runIdempotentAction(p, id, idem, { version, comment, to: to ?? null }, async (tx) => {
      const { doc, wf, step } = await this.lockInReview(tx, id, version);
      this.guardSubflowStep(step);
      const onBehalfOf = await this.stepAuthority(tx, p, doc, step);
      const t = state.returnDocument(toState(doc), wf, to);
      const closed = await this.docs.closeStepInstance(tx, { documentId: id, stepNo: step.stepNo, revision: doc.revision, assigneeId: p.id, decision: 'returned', comment: clean, onBehalfOf });
      if (!closed) throw conflict('This stage is not open on the paper, so the return was not recorded. Reload the paper and return it again.', { step: 'not_open' });
      await this.docs.applyTransition(tx, id, t, { returnedComment: clean });
      await this.deadlines.closeStep(tx, { documentId: id, revision: doc.revision, stepNo: step.stepNo, outcome: 'met' });
      await this.docs.logHandover(tx, { documentId: id, stepNo: step.stepNo, kind: 'return', actorId: p.id, reason: clean });
      const type = await this.typeById(tx, doc.docTypeId);
      // The paper goes back with a date on it: whoever has to fix it knows by when, and the notice says the same.
      const dueAt = await this.openReturnDeadline(tx, { documentId: id, revision: doc.revision });
      const due = { dueAt: dueAt.toISOString() };
      if (t.status === 'RETURNED') {
        await this.notifyCreator(tx, doc, 'returned', type.code, due);
      } else {
        await this.notifyRole(tx, doc, ROLE.ACCOUNTS_ADMIN, 'return_to_relay', type.code, due);
      }
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'document',
        entityId: id,
        action: 'return',
        before: { step: step.stepNo },
        after: { status: t.status, ...(via ? { viaAutomation: via } : {}) },
      });
      const returned = { ...doc, status: t.status, currentStep: t.currentStep };
      await this.emitAutomation(tx, {
        type: 'stage_returned',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(returned, type.code),
        trigger: { step: step.stepNo, fromStatus: doc.status, toStatus: t.status, actorId: p.id },
        dedupeKey: `stage_returned:${id}:${doc.revision}:${step.stepNo}`,
      });
      await this.emitAutomation(tx, {
        type: 'paper_status',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(returned, type.code),
        trigger: { step: t.currentStep, fromStatus: doc.status, toStatus: t.status, actorId: p.id },
        dedupeKey: `paper_status:${id}:${doc.revision}:${t.status}`,
      });
      await this.resolveSubflowParent(tx, { ...doc, status: t.status, currentStep: null }, p.id);
    });
  };
try { DocumentLifecycleService.prototype.returnDocument = __proto_DocumentLifecycleService_returnDocument; } catch { queueMicrotask(() => { DocumentLifecycleService.prototype.returnDocument = __proto_DocumentLifecycleService_returnDocument; }); }

const __proto_DocumentLifecycleService_spawnFromNode: DocumentLifecycleService['spawnFromNode'] = async function(this: DocumentLifecycleService, tx: Tx, input: { doc: DocumentRow; stepNo: number; approverId: string }) {
    const node = await tx.query('SELECT id, spawns FROM cycle_nodes WHERE workflow_id = $1 AND step_no = $2', [input.doc.workflowId, input.stepNo]);
    const spawns = (node.rows[0]?.spawns ?? []) as { typeCode?: string; required?: boolean }[];
    if (!node.rows[0] || spawns.length === 0) return;
    for (const spawn of spawns) {
      const typeCode = (spawn.typeCode ?? '').trim();
      // A stage set to raise a paper it cannot raise must not pass silently: the decision and the
      // child are written together, so the reason is named here instead of leaving a paper missing.
      if (!typeCode) {
        throw invalid(`Stage ${input.stepNo} is set to raise a paper but names no document type. A GM or CFO can fix the cycle, then the stage moves.`, { spawn: 'no_type' });
      }
      const type = await this.docs.findTypeByCode(tx, typeCode);
      if (!type) {
        throw invalid(`Stage ${input.stepNo} is set to raise a ${typeCode} paper, and no document type carries that code. A GM or CFO can fix the cycle, then the stage moves.`, { spawn: 'unknown_type' });
      }
      const already = await tx.query(
        'SELECT 1 FROM document_links WHERE parent_document_id = $1 AND node_id = $2 AND child_document_id IN (SELECT id FROM documents WHERE doc_type_id = $3)',
        [input.doc.id, node.rows[0].id, type.id],
      );
      if ((already.rowCount ?? 0) > 0) continue;
      // The dependent paper starts from its parent, not from a blank form: every field the two
      // types share carries the parent's value, and the amount follows when the child's type asks
      // for one. Its summary is the parent's — the codes themselves are read live through the
      // link, so nothing copied here can go stale.
      const childFields = new Set(type.formSchema.fields.filter((f) => f.reference !== true).map((f) => f.key));
      const inherited = Object.fromEntries(
        Object.entries(input.doc.payload ?? {}).filter(([key]) => childFields.has(key)),
      );
      const child = await this.docs.insertDraft(tx, {
        type,
        siteId: input.doc.siteId,
        departmentId: input.doc.departmentId,
        creatorId: input.doc.creatorId,
        amount: type.formSchema.amountRequired ? input.doc.amount : null,
        currency: type.formSchema.amountRequired ? input.doc.currency : null,
        summary: input.doc.summary,
        payload: inherited,
      });
      // The child is a paper the approver committed to, so it takes its own number from its type's
      // series now, in this transaction, and can be followed from the moment it exists.
      const siteCode = await this.docs.siteCode(tx, input.doc.siteId);
      const number = await this.docs.issueNumber(tx, type, input.doc.siteId, siteCode, new Date().getUTCFullYear());
      await this.docs.setNumber(tx, child.id, number);
      await this.inheritReferenceValues(tx, input.doc.id, child.id, type);
      await tx.query('INSERT INTO document_links (parent_document_id, child_document_id, node_id, required, created_by) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING', [
        input.doc.id, child.id, node.rows[0].id, spawn.required !== false, input.approverId,
      ]);
      await this.notifications.insertMany(tx, [{ userId: input.doc.creatorId, documentId: child.id, event: 'paper_spawned', payload: { typeCode: type.code, number, parentNumber: input.doc.number } }]);
      await this.audit.append(tx, { actorId: input.approverId, entity: 'document', entityId: child.id, action: 'spawned_from_parent', before: null, after: { parentId: input.doc.id, number, required: spawn.required !== false } });
    }
  };
try { DocumentLifecycleService.prototype.spawnFromNode = __proto_DocumentLifecycleService_spawnFromNode; } catch { queueMicrotask(() => { DocumentLifecycleService.prototype.spawnFromNode = __proto_DocumentLifecycleService_spawnFromNode; }); }

export type Tx = pg.PoolClient;

export interface IdempotentCreate {
  readonly key: string;
  readonly method: string;
  readonly path: string;
}

export interface CreateDraftResult {
  readonly document: DocumentRow;
  readonly replayed: boolean;
}

export interface BulkApprovalResult {
  id: string;
  ok: boolean;
  code?: string;
  reason?: string;
  message?: string;
}
