import { withTransaction } from '../../infrastructure/db/pool.js';
import { AppError } from '../../shared/errors.js';
import type { Principal } from '../../domain/authorization.js';
import { actionConfigSchema } from '../../domain/automation-definition.js';
import { renderText, type AutomationContext } from '../../domain/automation-condition.js';
import { assertFieldsEditable } from '../../domain/rules/fields.js';
import { buildPayloadValidator } from '../../domain/form-schema.js';
import type { EventRow, RunRow, StepRow } from '../../infrastructure/repositories/automation-repository.js';
import { StepFailure, isUniqueViolation, refusal } from '../automation-engine-core.js';
import { AutomationActionHandlers } from './part_0.js';

const __proto_AutomationActionHandlers_setField: AutomationActionHandlers['setField'] = async function(this: AutomationActionHandlers, args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow }, config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'set_field' }>) {
    return withTransaction(this.pool, async (tx) => {
      const doc = await this.paperFor(config.target, args, tx);
      const type = await this.repo.documentTypeById(tx, doc.docTypeId);
      const value = renderText(config.value, args.context);
      // An automation is the system moving the paper, not a person with a role: the acting account's role
      // decides nothing about whether a field may be written. What a field genuinely cannot do is change
      // once the paper is closed - the content of an approved, paid or cancelled paper is what was
      // approved, paid or cancelled - or once this revision has been signed, because the mark is on the
      // words that were there. Everything else an ordinary field on a paper the workflow is acting on is
      // writable, including while it is in review: that is the whole point of a workflow on
      // paper_submitted, whose paper is always in review when it runs.
      const closed = doc.status === 'APPROVED' || doc.status === 'PAID' || doc.status === 'CANCELLED';
      const signed = await this.repo.hasSignatureOnRevision(tx, doc.id, doc.revision);
      if (closed || signed) {
        throw new StepFailure(
          'field_not_writable_in_state',
          false,
          signed ? `the paper has been signed on this revision, so its fields cannot change` : `the paper is ${doc.status}, so its fields cannot change`,
        );
      }
      // What the paper is approved on is not a workflow's to change once it has left draft. An automation
      // that could rewrite the amount while the paper waits at the CFO's stage would have the CFO
      // approve something they never read, which is the harm the guard exists for; a person who needs to
      // change it edits the paper or returns it. An ordinary field the node names - a purpose, a note,
      // the workflow's own bookkeeping - is writable at any open state, which is what a workflow on
      // paper_submitted is for.
      if (doc.status !== 'DRAFT' && doc.approvalFields.includes(config.field)) {
        throw new StepFailure(
          'field_not_writable_in_state',
          false,
          `${config.field} is what the paper is approved on, and the paper has left draft`,
        );
      }
      const scope = {
        siteId: doc.siteId,
        departmentId: doc.departmentId ?? null,
        documentTypeId: doc.docTypeId,
        paperId: doc.id,
        paper: {
          id: doc.id,
          siteId: doc.siteId,
          departmentId: doc.departmentId ?? null,
          documentTypeId: doc.docTypeId,
          status: doc.status,
          creatorId: doc.creatorId,
          amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
          stepNo: doc.currentStep ?? null,
        },
      };
      try {
        assertFieldsEditable(args.principal, scope, [config.field]);
      } catch (err) {
        const why = err instanceof AppError ? err.message : 'a rule forbids this field';
        throw new StepFailure('field_refused_by_rule', false, `${config.field} may not be written: ${why}`);
      }
      if (config.field === 'amount' || config.field === 'summary' || config.field === 'currency') {
        await this.repo.updateDocumentContent(tx, {
          id: doc.id,
          ...(config.field === 'amount' ? { amount: value === '' ? null : value } : {}),
          ...(config.field === 'currency' ? { currency: value === '' ? null : value } : {}),
          ...(config.field === 'summary' ? { summary: value } : {}),
        });
        await this.deps.audit.append(tx, {
          actorId: args.principal.id,
          entity: 'document',
          entityId: doc.id,
          action: 'automation_set_field',
          before: { field: config.field },
          after: { value, automation: { workflowId: args.run.workflowId, runId: args.run.id, stepId: args.step.id } },
        });
        return { kind: 'continue', output: { paperId: doc.id, field: config.field } };
      }
      const schema = (type?.formSchema ?? { amountRequired: false, fields: [] }) as { amountRequired: boolean; fields: { key: string; type: string }[] };
      const field = (schema.fields ?? []).find((f) => f.key === config.field);
      if (!field) throw new StepFailure('field_unknown', false, `document type ${type?.code ?? doc.docTypeId} has no field ${config.field}`);
      const coerced = field.type === 'number' ? Number(value.replace(/,/g, '')) : value;
      const payload = { ...doc.payload, [config.field]: coerced };
      const validator = buildPayloadValidator(schema as never);
      if (!validator.safeParse(payload).success) throw new StepFailure('payload_invalid', false, `${config.field} does not accept that value`);
      await this.repo.updateDocumentContent(tx, { id: doc.id, payload });
      await this.deps.audit.append(tx, {
        actorId: args.principal.id,
        entity: 'document',
        entityId: doc.id,
        action: 'automation_set_field',
        before: { field: config.field, value: doc.payload[config.field] ?? null },
        after: { value: coerced, automation: { workflowId: args.run.workflowId, runId: args.run.id, stepId: args.step.id } },
      });
      return { kind: 'continue', output: { paperId: doc.id, field: config.field } };
    });
  };
try { AutomationActionHandlers.prototype.setField = __proto_AutomationActionHandlers_setField; } catch { queueMicrotask(() => { AutomationActionHandlers.prototype.setField = __proto_AutomationActionHandlers_setField; }); }

const __proto_AutomationActionHandlers_createPaper: AutomationActionHandlers['createPaper'] = async function(this: AutomationActionHandlers, args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow }, config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'create_paper' }>) {
    const type = await this.repo.documentTypeByCode(this.pool, config.typeCode);
    if (!type) throw new StepFailure('type_unknown', false, `document type ${config.typeCode} does not exist`);
    const siteId = config.siteFrom === 'trigger' ? String(args.context.paper?.siteId ?? '') : String(config.siteId ?? '');
    if (!siteId) throw new StepFailure('definition_invalid', false, 'the new paper has no factory');
    const creatorId =
      config.creatorFrom === 'trigger_actor'
        ? String(args.event.actorId ?? '')
        : config.creatorFrom === 'fixed'
          ? String(config.creatorId ?? '')
          : args.principal.id;
    if (!creatorId) throw new StepFailure('account_unknown', false, 'the trigger carried no account to raise the paper for');
    const payload: Record<string, unknown> = {};
    for (const [key, template] of Object.entries(config.values)) payload[key] = renderText(template, args.context);
    const amount = config.amount ? renderText(config.amount, args.context).trim() : '';
    const currency = config.currency ? renderText(config.currency, args.context).trim() : '';

    // A step that re-runs after a crash finds the paper it already raised instead of raising a second.
    let documentId = await this.repo.documentOfStep(this.pool, args.step.id);
    if (!documentId) {
      try {
        const doc = await this.deps.lifecycle.createDraft(args.principal, {
          typeCode: config.typeCode,
          siteId,
          summary: renderText(config.summary, args.context).slice(0, 200) || type.code,
          amount: amount === '' ? null : amount,
          currency: currency === '' ? null : currency,
          payload,
          ...(creatorId !== args.principal.id ? { onBehalfOfId: creatorId } : {}),
          automationStepId: args.step.id,
        });
        documentId = doc.id;
      } catch (err) {
        if (isUniqueViolation(err)) documentId = await this.repo.documentOfStep(this.pool, args.step.id);
        else throw refusal(err, 'paper_create_refused');
      }
    }
    if (!documentId) throw new StepFailure('paper_create_refused', false, 'the paper was not created');
    // The run stands for the paper from the moment it exists, not from the moment the step finishes:
    // if the submit below is refused, the paper is real, and the failure notice has to be able to name
    // it and reach the person who triggered the automation.
    await this.repo.setRunDocument(this.pool, args.run.id, documentId);
    if (config.submit) {
      const doc = await this.repo.documentById(this.pool, documentId);
      if (doc && doc.status === 'DRAFT') {
        try {
          await this.deps.lifecycle.submit(args.principal, documentId, doc.version);
        } catch (err) {
          // The paper exists, carries a number and stays on the run: what was refused is the sending,
          // not the creation, and a notice that says "the paper could not be created" sends the person
          // looking for a paper that is sitting in their drafts.
          throw refusal(err, 'paper_submit_refused');
        }
      }
    }
    return { kind: 'continue', output: { paperId: documentId, submitted: config.submit }, vars: { createdPaperId: documentId } };
  };
try { AutomationActionHandlers.prototype.createPaper = __proto_AutomationActionHandlers_createPaper; } catch { queueMicrotask(() => { AutomationActionHandlers.prototype.createPaper = __proto_AutomationActionHandlers_createPaper; }); }
