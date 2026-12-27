import { forbidden, invalid } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { type Principal } from '../../domain/authorization.js';
import * as state from '../../domain/document-state.js';
import { can } from '../../domain/capabilities.js';
import { assertFieldsEditable } from '../../domain/rules/fields.js';
import { missingRequiredSlots } from '../../domain/paper-form.js';
import { toState, type DraftInput, type IdempotentRequest } from '../document-core.js';
import { DocumentLifecycleService } from './part_0.js';

const __proto_DocumentLifecycleService_submit: DocumentLifecycleService['submit'] = async function(this: DocumentLifecycleService, p: Principal, id: string, version: number, idem?: IdempotentRequest | null) {
    return this.runIdempotentAction(p, id, idem, { version }, async (tx) => {
      const doc = await this.lockOwned(tx, id, version);
      const wf = await this.docs.loadWorkflow(tx, doc.workflowId);
      const type = await this.typeById(tx, doc.docTypeId);
      this.validatePayload(type, doc.payload);
      // A submit carries the draft's values into the approval route. A field this account may not set
      // stops it here and names the field, so a rule written after the draft still holds the paper.
      assertFieldsEditable(p, this.fieldScope(doc), Object.keys(doc.payload ?? {}));
      if (type.formSchema.amountRequired && !doc.amount) throw invalid('Amount is required', { amount: 'required' });
      if (type.minAttachments > 0 || type.attachmentSlots.some((slot) => slot.required)) {
        const files = (await tx.query('SELECT slot_key FROM attachments WHERE document_id = $1', [id])).rows;
        if (files.length < type.minAttachments) throw invalid(`This document type needs at least ${type.minAttachments} attachment(s)`, { attachments: 'required' });
        // A required slot is a named paper the type must carry; any other file does not fill it.
        const missing = missingRequiredSlots(type.attachmentSlots, files.map((f) => f.slot_key as string | null));
        if (missing.length > 0) {
          throw invalid(`This document type needs a file for: ${missing.map((slot) => slot.nameEn).join(', ')}`, {
            attachments: 'slot_required',
            slot: missing[0]!.key,
          });
        }
      }
      // A paper raised from another paper cannot move until that parent is approved, where the link
      // says it must be. The rule is data, set on the node, not a chain in the code.
      await this.links.assertParentsAllowSubmit(tx, id);
      // A budget is a limit, not a report: a paper that would take its department past what is left
      // of its line for the period is refused here, before anything is written, and the refusal says
      // which line, what it had left and what the paper asks for.
      await this.budgets.assertAffordable(tx, doc);
      const t = state.submit(toState(doc), wf, p.id);
      // The whole route the paper will take is checked here, branch by branch, against the values the
      // paper carries now: a stage that reaches nobody can never be decided, so a paper is not
      // accepted into a route it cannot finish. A resubmission is checked again, because an edit can
      // change the side of a branch the paper takes.
      await this.assertRouteCanBeHeld(tx, { ...doc, revision: t.revision }, wf, t.currentStep!);
      const firstSubmit = doc.number === null;
      let number = doc.number;
      if (!number) {
        const siteCode = await this.docs.siteCode(tx, doc.siteId);
        number = await this.docs.issueNumber(tx, type, doc.siteId, siteCode, new Date().getUTCFullYear());
        await this.docs.setNumber(tx, id, number);
      }
      await this.docs.applyTransition(tx, id, t, { submittedAt: true });
      await this.docs.openStepInstance(tx, id, t.currentStep!, t.revision);
      // Sending a returned paper back ends the clock that return started; the new cycle opens its own.
      if (doc.status === 'RETURNED') await this.deadlines.closeReturn(tx, { documentId: id, revision: doc.revision, outcome: 'met' });
      const stepDueAt = await this.openStepDeadline(tx, { documentId: id, revision: t.revision, workflowId: doc.workflowId }, t.currentStep!);
      await this.docs.logHandover(tx, { documentId: id, stepNo: t.currentStep, kind: 'submit', actorId: p.id });
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'submit', before: { status: doc.status }, after: { status: t.status, step: t.currentStep, dueAt: stepDueAt?.toISOString() ?? null } });
      await this.notifyStepHolders(tx, { ...doc, revision: t.revision }, wf, t.currentStep!, type.code, stepDueAt ? { dueAt: stepDueAt.toISOString() } : {});
      await this.enterSubflow(tx, { ...doc, status: t.status, currentStep: t.currentStep, revision: t.revision, number }, wf, p.id);
      // A paper enters the world once, when it first leaves the writer's hands.
      if (firstSubmit) await this.notices.paperCreated(tx, { doc: { ...doc, number }, wf, typeCode: type.code, firstStepNo: t.currentStep! });
      const after = { ...doc, number, status: t.status, currentStep: t.currentStep };
      await this.emitAutomation(tx, {
        type: 'paper_submitted',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(after, type.code),
        trigger: { fromStatus: doc.status, toStatus: t.status, step: t.currentStep },
        dedupeKey: `paper_submitted:${id}:${t.revision}`,
      });
      await this.emitAutomation(tx, {
        type: 'paper_status',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(after, type.code),
        trigger: { fromStatus: doc.status, toStatus: t.status, step: t.currentStep },
        dedupeKey: `paper_status:${id}:${t.revision}:${t.status}`,
      });
    });
  };
try { DocumentLifecycleService.prototype.submit = __proto_DocumentLifecycleService_submit; } catch { queueMicrotask(() => { DocumentLifecycleService.prototype.submit = __proto_DocumentLifecycleService_submit; }); }

const __proto_DocumentLifecycleService_updateDraft: DocumentLifecycleService['updateDraft'] = async function(this: DocumentLifecycleService, p: Principal, id: string, version: number, input: Pick<DraftInput, 'summary' | 'amount' | 'currency' | 'payload'>) {
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.lockOwned(tx, id, version);
      const afterSubmit = doc.status === 'IN_REVIEW' && doc.creatorId === p.id && can(p, 'documents.editAfterSubmit', doc.siteId);
      if (!state.canEdit(toState(doc), p.id) && !afterSubmit) throw forbidden('Document is not editable');
      const type = await this.typeById(tx, doc.docTypeId);
      const payload = this.validatePayload(type, input.payload);
      // Only what this edit changes is asked about: a rule that forbids a field stops the write that
      // sets it, and names the field, rather than refusing an edit that never touched it.
      const before = (doc.payload ?? {}) as Record<string, unknown>;
      const changed = Object.keys(payload).filter((key) => JSON.stringify(payload[key] ?? null) !== JSON.stringify(before[key] ?? null));
      if ((input.amount ?? null) !== (doc.amount ?? null)) changed.push('amount');
      assertFieldsEditable(p, this.fieldScope(doc), changed);
      // An edit can change the side of a branch the paper takes, so the route it is on is checked
      // again against the values it now carries.
      if (doc.status === 'IN_REVIEW' && doc.currentStep !== null) {
        const wf = await this.docs.loadWorkflow(tx, doc.workflowId);
        await this.assertRouteCanBeHeld(tx, { ...doc, amount: input.amount ?? null, payload }, wf, doc.currentStep);
      }
      await this.docs.updateContent(tx, id, {
        amount: input.amount ?? null,
        currency: input.currency ?? null,
        summary: input.summary,
        payload,
      });
      // Dependent papers follow their parent live: drafts still carrying the old summary take the
      // new one in this same transaction, so parent and child never disagree on screen.
      await this.links.syncDependentDrafts(tx, id, doc.summary, input.summary);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: afterSubmit ? 'edit_after_submit' : 'update_content', before: { version: doc.version }, after: { version: doc.version + 1 } });
      // A field that changed is an event of its own, one per key, so a workflow can listen for exactly
      // the field it cares about instead of for "the paper was edited".
      for (const [key, value] of Object.entries(payload)) {
        const before = doc.payload[key];
        if (JSON.stringify(before ?? null) === JSON.stringify(value ?? null)) continue;
        await this.emitAutomation(tx, {
          type: 'field_changed',
          documentId: id,
          siteId: doc.siteId,
          actorId: p.id,
          paper: this.automationSnapshot({ ...doc, payload }, type.code),
          trigger: { field: key, value: value === null || value === undefined ? '' : String(value), from: before === null || before === undefined ? '' : String(before) },
          dedupeKey: `field_changed:${id}:${doc.version + 1}:${key}`,
        });
      }
    });
  };
try { DocumentLifecycleService.prototype.updateDraft = __proto_DocumentLifecycleService_updateDraft; } catch { queueMicrotask(() => { DocumentLifecycleService.prototype.updateDraft = __proto_DocumentLifecycleService_updateDraft; }); }
