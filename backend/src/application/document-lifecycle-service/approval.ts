import { conflict, invalid } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import * as state from '../../domain/document-state.js';
import { decodeSignature, validateSignatureImage, type SignaturePayload } from '../../domain/signature.js';
import type { AutomationVia } from '../../domain/automation-policy.js';
import { toState, type IdempotentRequest } from '../document-core.js';
import { quorumMet, quorumOf } from '../../domain/quorum.js';
import { DocumentLifecycleService } from './document-lifecycle-service.js';

export const __DocumentLifecycleService_approve: DocumentLifecycleService['approve'] = async function(this: DocumentLifecycleService, p: Principal, id: string, version: number, signature?: SignaturePayload | null, via?: AutomationVia, idem?: IdempotentRequest | null) {
    const drawn = decodeSignature(signature, this.limits.signatureMaxBytes);
    // What other systems are told once the approval has committed, so a queued call never describes a
    // decision that rolled back.
    const announcement: { value: { documentId: string; number: string | null; typeCode: string; stepNo: number; status: string; workflowId: string } | null } = { value: null };
    const replayed = await this.runIdempotentAction(p, id, idem, { version, signature: signature ?? null }, async (tx) => {
      const { doc, wf, step } = await this.lockInReview(tx, id, version);
      this.guardSubflowStep(step);
      const onBehalfOf = await this.stepAuthority(tx, p, doc, step);
      const type = await this.typeById(tx, doc.docTypeId);
      const active = drawn ? null : await this.userSignatures.getActive(tx, p.id);
      // A stored picture that no longer passes the image checks (written before they existed, or
      // past a size limit the operator has since lowered) is no signature at all: it must not be
      // copied onto the paper to break at print time, and a stage that needs a signature blocks
      // until the approver replaces it.
      let stored: { mime: string; bytes: Buffer } | null = null;
      if (active) {
        try {
          stored = validateSignatureImage(active.mime, active.bytes, this.limits.signatureMaxBytes);
        } catch {
          stored = null;
        }
      }
      const mark = drawn ?? stored;
      if (this.signatureRequired(type, step) && !mark) throw invalid('This stage needs the approver\u2019s signature; set yours on your account first', { signature: 'required' });
      // The amount can change between submit and approve, and the budget can change under a paper
      // already in its cycle. The same reading of the line decides here again: a decision that would
      // cross the limit is refused, and the paper stays exactly where it was.
      await this.budgets.assertAffordable(tx, doc);
      // Parallel approval (#15): a stage needing several approvers records this
      // approval as a vote and the paper stays until the quorum is met. The vote
      // is keyed by the seat it counts for, so a deputy and their delegator
      // cannot count twice, and nobody votes twice. Only the approval that
      // completes the stage spawns, signs, advances and announces below.
      const quorumRequired = quorumOf(step);
      if (quorumRequired > 1) {
        const vote = await tx.query(
          `INSERT INTO step_approvals (document_id, step_no, revision, approver_id, authority_id)
           VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING id`,
          [id, step.stepNo, doc.revision, p.id, onBehalfOf ?? p.id],
        );
        if ((vote.rowCount ?? 0) === 0) {
          throw conflict('You have already approved this stage; it is waiting for the remaining approvers.', { step: 'quorum_voted' });
        }
        const counted = await tx.query(
          'SELECT count(*)::int AS n FROM step_approvals WHERE document_id = $1 AND step_no = $2 AND revision = $3',
          [id, step.stepNo, doc.revision],
        );
        const votes = counted.rows[0].n as number;
        if (!quorumMet(quorumRequired, votes)) {
          await this.docs.applyTransition(tx, id, { status: doc.status, currentStep: doc.currentStep, revision: doc.revision, handoverKind: 'approve', fromStep: step.stepNo });
          const behalfer = onBehalfOf ? await this.users.fullName(tx, onBehalfOf) : null;
          await this.docs.logHandover(tx, {
            documentId: id, stepNo: step.stepNo, kind: 'approve', actorId: p.id,
            reason: `quorum ${votes}/${quorumRequired}${behalfer ? ` on behalf of ${behalfer}` : ''}`,
          });
          const remaining = await this.stepHolderIds(tx, doc, step);
          await this.notifications.insertMany(tx, remaining.map((userId) => ({
            userId, documentId: id, event: 'awaiting_action',
            payload: { typeCode: type.code, step: step.stepNo, quorumApproved: votes, quorumRequired },
          })));
          await this.audit.append(tx, {
            actorId: p.id, entity: 'document', entityId: id, action: 'approve',
            before: { step: step.stepNo },
            after: { step: step.stepNo, quorum: { approved: votes, required: quorumRequired, completed: false }, ...(onBehalfOf ? { onBehalfOf } : {}) },
          });
          return;
        }
      }
      // A node can be configured to produce other papers. Those are raised here, in the same
      // transaction as the approval, and linked to this one, so the tree is never half-written.
      await this.spawnFromNode(tx, { doc, stepNo: step.stepNo, approverId: p.id });
      // Where the paper goes next is resolved once: the side its condition chooses, or the stage after
      // this one. The stage it lands in must have someone to hold it, or the decision would be thrown
      // away and the paper would sit where nobody can move it.
      const { next, branch } = await this.nextStage(tx, doc, wf, step.stepNo);
      const t = state.approve(toState(doc), wf, next ? next.stepNo : null);
      await this.assertStageHasHolder(tx, { ...doc, revision: t.revision }, wf, t.status, t.currentStep);
      // A decision that lands on no open step is a decision nobody can see, so it is refused here
      // instead of being recorded on the paper alone.
      const closed = await this.docs.closeStepInstance(tx, { documentId: id, stepNo: step.stepNo, revision: doc.revision, assigneeId: p.id, decision: 'approved', onBehalfOf, branchSide: branch?.branch ?? null });
      if (!closed) throw conflict('This stage is not open on the paper, so the approval was not recorded. Reload the paper and approve it again.', { step: 'not_open' });
      if (mark) {
        const signer = await this.users.identity(tx, p.id);
        await this.signatures.record(tx, {
          documentId: id,
          stepNo: step.stepNo,
          revision: doc.revision,
          signerId: p.id,
          onBehalfOf,
          mime: mark.mime,
          bytes: mark.bytes,
          signerName: signer?.fullName ?? '',
          signerPublicId: signer?.publicId ?? '',
          signerRoleCode: step.roleCode ?? p.roles[0] ?? 'standard_user',
        });
      }
      await this.docs.applyTransition(tx, id, t);
      await this.deadlines.closeStep(tx, { documentId: id, revision: doc.revision, stepNo: step.stepNo, outcome: 'met' });
      const behalfer = onBehalfOf ? await this.users.fullName(tx, onBehalfOf) : null;
      await this.docs.logHandover(tx, { documentId: id, stepNo: step.stepNo, kind: 'approve', actorId: p.id, ...(behalfer ? { reason: `on behalf of ${behalfer}` } : {}) });
      if (t.currentStep !== null) {
        await this.docs.openStepInstance(tx, id, t.currentStep, doc.revision);
        const stepDueAt = await this.openStepDeadline(tx, { documentId: id, revision: doc.revision, workflowId: doc.workflowId }, t.currentStep);
        await this.notifyStepHolders(tx, doc, wf, t.currentStep, type.code, stepDueAt ? { dueAt: stepDueAt.toISOString() } : {});
        await this.enterSubflow(tx, { ...doc, status: t.status, currentStep: t.currentStep }, wf, p.id);
      } else {
        await this.notifyCreator(tx, doc, t.status === state.DocumentStatus.Approved ? 'approved' : 'at_purchasing', type.code);
        await this.resolveSubflowParent(tx, { ...doc, status: t.status, currentStep: null }, p.id);
      }
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'document',
        entityId: id,
        action: 'approve',
        before: { step: step.stepNo },
        after: {
          status: t.status,
          step: t.currentStep,
          signed: Boolean(mark),
          signedFrom: drawn ? 'request' : mark ? 'account' : null,
          ...(mark && active ? { signatureId: active.id, signatureLabel: active.label } : {}),
          ...(onBehalfOf ? { onBehalfOf } : {}),
          ...(via ? { viaAutomation: via } : {}),
        },
      });
      const approved = { ...doc, status: t.status, currentStep: t.currentStep };
      await this.emitAutomation(tx, {
        type: 'stage_approved',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(approved, type.code),
        trigger: { step: step.stepNo, fromStatus: doc.status, toStatus: t.status, actorId: p.id },
        dedupeKey: `stage_approved:${id}:${doc.revision}:${step.stepNo}`,
      });
      await this.emitAutomation(tx, {
        type: 'paper_status',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(approved, type.code),
        trigger: { step: t.currentStep, fromStatus: doc.status, toStatus: t.status, actorId: p.id },
        dedupeKey: `paper_status:${id}:${doc.revision}:${t.status}`,
      });
      announcement.value = { documentId: id, number: doc.number, typeCode: type.code, stepNo: step.stepNo, status: t.status, workflowId: doc.workflowId };
    });
    // A completed stage is an event another system can be told about; the queue is written after the
    // approval is committed, so a rolled-back decision is never announced.
    const announced = announcement.value;
    if (announced) {
      const node = await this.pool.query('SELECT id FROM cycle_nodes WHERE workflow_id = $1 AND step_no = $2', [announced.workflowId, announced.stepNo]);
      // The event travels through the connections the approver may use: their own, or one shared with
      // them. A person who has connected nothing sends nothing, and the call would name whose it was.
      await this.integrations?.enqueue('stage.approved', null, announced.documentId, {
        document: { id: announced.documentId, number: announced.number, type: announced.typeCode, status: announced.status },
        step: announced.stepNo,
        approver: p.id,
      }, (node.rows[0]?.id as string | undefined) ?? null, p);
    }
    return replayed;
  };
