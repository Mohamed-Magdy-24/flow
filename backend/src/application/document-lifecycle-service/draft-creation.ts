import { forbidden, forbiddenBecause, invalid } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { hasSiteAccess, type Principal } from '../../domain/authorization.js';
import { can } from '../../domain/capabilities.js';
import { holdsPaperRight, PAPER_PERMISSION } from '../../domain/paper-permissions.js';
import { assertFieldsEditable } from '../../domain/rules/fields.js';
import { type DraftInput } from '../document-core.js';
import { idempotencyRequestHash, isIdempotencyClaimConflict } from '../../domain/idempotency.js';
import { DocumentLifecycleService } from './document-lifecycle-service.js';
import { DocumentStatus } from '../../domain/document-state.js';
import type { IdempotentCreate } from './return-and-spawn.js';

export const __DocumentLifecycleService_createDraftOnce: DocumentLifecycleService['createDraftOnce'] = async function(this: DocumentLifecycleService, p: Principal, input: DraftInput, idem: IdempotentCreate | null) {
    // The hash covers the request as sent, before validation normalises the
    // payload: a retry sends the same body, so it hashes the same.
    const requestHash = idem
      ? idempotencyRequestHash(idem.method, idem.path, {
          typeCode: input.typeCode,
          siteId: input.siteId,
          onBehalfOfId: input.onBehalfOfId ?? null,
          summary: input.summary,
          amount: input.amount ?? null,
          currency: input.currency ?? null,
          payload: input.payload,
        })
      : null;
    if (idem && requestHash) {
      const stored = await this.idempotency.find(this.pool, p.id, idem.key);
      if (stored) return this.replayStored(stored, requestHash);
    }
    const type = await this.requireType(input.typeCode);
    if (!this.creatable(p, type)) throw forbiddenBecause('type_not_granted', 'Your account cannot create this document type');
    if (!p.siteIds.includes(input.siteId) || !hasSiteAccess(p, input.siteId)) throw forbiddenBecause('no_location_access', 'No access to this factory');
    // Per-account switch on top of type and factory grants; default allows exactly what the grants allow.
    if (!can(p, 'documents.create', input.siteId)) throw forbiddenBecause('cannot_create', 'Creating documents is disabled for this account');
    // Who may create a paper in a factory is a paper right, set per person on the access screen.
    if (!holdsPaperRight(p, PAPER_PERMISSION.create, input.siteId)) throw forbiddenBecause('cannot_create', 'Creating papers in this factory is not allowed for your account');
    const payload = this.validatePayload(type, input.payload);
    // His 17.7: the uploader chooses whether the paper is custody on a person. Custody is money a
    // person must settle, so a type that carries no amount has nothing to be custody of: the choice
    // is refused with its cause rather than stored as a flag that means nothing.
    const custody = input.custody === true;
    if (custody && !type.formSchema.amountRequired) {
      throw invalid('This paper type carries no amount, so it cannot be custody on a person', { custody: 'no_amount' });
    }
    let owner: Principal = p;
    if (input.onBehalfOfId && input.onBehalfOfId !== p.id) {
      if (!can(p, 'documents.createOnBehalf', input.siteId)) throw forbidden('Creating documents on behalf of someone is not allowed for your account');
      const target = await this.users.loadPrincipal(this.pool, input.onBehalfOfId);
      if (!target || !target.siteIds.includes(input.siteId) || !hasSiteAccess(target, input.siteId)) throw invalid('That person does not work at this factory', { onBehalfOfId: 'unknown' });
      if (!this.creatable(target, type)) throw invalid('That person cannot create this document type', { onBehalfOfId: 'type' });
      owner = target;
    }
    // A field this account may not set is refused when the draft is written, so a forbidden value
    // cannot enter the paper and be carried by it afterwards.
    assertFieldsEditable(
      p,
      {
        siteId: input.siteId,
        departmentId: owner.departmentId,
        documentTypeId: type.id,
        paperId: '',
        paper: {
          id: '',
          siteId: input.siteId,
          departmentId: owner.departmentId,
          documentTypeId: type.id,
          status: DocumentStatus.Draft,
          creatorId: owner.id,
          amount: input.amount === undefined || input.amount === null ? null : Number(input.amount),
          stepNo: null,
        },
      },
      Object.keys(payload),
    );
    try {
      return await withTransaction(this.pool, async (tx) => {
        // The claim is taken first, inside this transaction: a concurrent
        // double-submit waits here until this creation commits, then its
        // claim fails and everything it wrote rolls back with it.
        if (idem && requestHash) {
          await this.idempotency.claim(tx, { userId: p.id, key: idem.key, method: idem.method, path: idem.path, requestHash });
        }
        const doc = await this.docs.insertDraft(tx, {
          type,
          siteId: input.siteId,
          departmentId: owner.departmentId,
          creatorId: owner.id,
          amount: input.amount ?? null,
          currency: input.currency ?? null,
          summary: input.summary,
          payload,
          automationStepId: input.automationStepId,
          isDemo: input.isDemo,
          // The person it is on: whoever the paper was raised for, which is the creator unless an
          // account raised it on somebody else's behalf.
          custody,
          custodyHolderId: custody ? owner.id : null,
        });
        await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: doc.id, action: 'create_draft', before: null, after: { type: type.code, ...(owner.id !== p.id ? { onBehalfOf: owner.id } : {}) } });
        if (owner.id !== p.id) await this.notifications.insertMany(tx, [{ userId: owner.id, documentId: doc.id, event: 'draft_created_for_you', payload: { typeCode: type.code } }]);
        // A demo paper (#51) never fires automations: exploring must not
        // send webhooks or raise real work.
        if (!input.isDemo) await this.emitAutomation(tx, {
          type: 'paper_created',
          documentId: doc.id,
          siteId: doc.siteId,
          actorId: p.id,
          paper: this.automationSnapshot(doc, type.code),
          trigger: { kind: 'created' },
          dedupeKey: `paper_created:${doc.id}`,
        });
        // The replayable response is stored in the same commit as the paper:
        // there is no moment where the paper exists but a retry cannot find it.
        if (idem) {
          await this.idempotency.complete(tx, { userId: p.id, key: idem.key, responseStatus: 201, responseBody: doc, documentId: doc.id });
        }
        return { document: doc, replayed: false };
      });
    } catch (err) {
      // The losing side of a concurrent double-submit: its transaction has
      // rolled back, and the winner's stored response is the answer.
      if (idem && requestHash && isIdempotencyClaimConflict(err)) {
        const stored = await this.idempotency.find(this.pool, p.id, idem.key);
        if (stored) return this.replayStored(stored, requestHash);
      }
      throw err;
    }
  };
