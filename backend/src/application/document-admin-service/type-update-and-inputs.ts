import { approvalFieldsSchema, invalidApprovalField } from '../../domain/approval-fields.js';
import { attachmentSlotsSchema, signaturePlacementsSchema, type AttachmentSlot, type SignaturePlacement } from '../../domain/paper-form.js';
import { z } from 'zod';
import { nameField } from '../../domain/field-rules.js';
import { invalid, notFound } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { fieldSchema, type FormSchema } from '../../domain/form-schema.js';
import { type StatusEntry } from '../../domain/document-statuses.js';
import { RETURN_TARGETS } from '../../domain/workflow.js';
import { stagePermissionsSchema, stagePermissionsSignature, type StagePermissions } from '../../domain/stage-permissions.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { DocumentAdminService } from './document-admin-service.js';

export const __DocumentAdminService_update: DocumentAdminService['update'] = async function(this: DocumentAdminService, p: Principal, id: string, input: TypeInput) {
    this.require(p);
    this.checkContent(input);
    await this.checkRoles(input);
    return withTransaction(this.pool, async (tx) => {
      const [current] = await this.load(tx, id);
      if (!current) throw notFound('Document type not found');
      const approvalFields = input.approvalFields ?? current.approvalFields;
      if (invalidApprovalField(approvalFields, input.fields)) throw invalid('Approval fields must name fields on this type', { approvalFields: 'unknown_field' });
      const same =
        current.terminalState === input.terminalState &&
        current.steps.length === input.steps.length &&
        current.steps.every(
          (s, i) =>
            s.roleCode === input.steps[i]!.roleCode &&
            s.assigneeUserId === input.steps[i]!.assigneeUserId &&
            s.resolver === input.steps[i]!.resolver &&
            s.actionKind === input.steps[i]!.actionKind &&
            s.returnTo === input.steps[i]!.returnTo &&
            s.requiresSignature === input.steps[i]!.requiresSignature &&
            (s.approvalQuorum ?? 1) === input.steps[i]!.approvalQuorum &&
            stagePermissionsSignature(s.stagePermissions) === stagePermissionsSignature(input.steps[i]!.stagePermissions),
        );
      const statusList = this.statusList(input, current.statuses);
      let workflowId = current.workflowId;
      if (!same) {
        const n = Number((await tx.query('SELECT count(*) AS n FROM workflows WHERE code LIKE $1', [`${current.code}\\_%`])).rows[0].n);
        workflowId = await this.insertWorkflow(tx, `${current.code}_${n + 1}_${Date.now().toString(36)}`, input.nameEn, input);
      }
      await tx.query(
        `UPDATE document_types SET name_en=$2, name_ar=$3, workflow_id=$4, creator_roles=$5, form_schema=$6, enabled=$7, min_attachments=$8, requires_signature=$9, allow_self_payment=$10, approval_fields=$11, attachment_slots=$12, signature_placements=$13 WHERE id=$1`,
        [id, input.nameEn, input.nameAr, workflowId, input.creatorRoles, JSON.stringify({ amountRequired: input.amountRequired, fields: input.fields }), input.enabled, input.minAttachments, input.requiresSignature, input.allowSelfPayment, approvalFields, JSON.stringify(input.attachmentSlots), JSON.stringify(input.signaturePlacements)],
      );
      await this.statuses.replace(tx, id, statusList);
      if (!same) await this.notices.cycleCreated(tx, { code: current.code, name: input.nameEn, steps: input.steps });
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'document_type',
        entityId: id,
        action: 'update',
        before: { steps: current.steps.map((s) => s.roleCode), enabled: current.enabled, creatorRoles: current.creatorRoles, minAttachments: current.minAttachments, requiresSignature: current.requiresSignature, allowSelfPayment: current.allowSelfPayment, approvalFields: current.approvalFields },
        after: { steps: input.steps.map((s) => s.roleCode), enabled: input.enabled, creatorRoles: input.creatorRoles, minAttachments: input.minAttachments, requiresSignature: input.requiresSignature, allowSelfPayment: input.allowSelfPayment, approvalFields },
      });
      return { newWorkflowVersion: !same };
    });
  };

export const roleCode = z.string().regex(/^[a-z][a-z0-9_]{1,59}$/, 'unknown role');

export const statusName = z.string().trim().max(80).nullable().optional();

export const stepInput = z
  .object({
    /** The role that holds the stage; null when the stage is given to one named employee. */
    roleCode: roleCode.nullable().default(null),
    /** The one employee who holds this stage instead of a role. */
    assigneeUserId: z.string().uuid().nullable().default(null),
    resolver: z.enum(['creator_department_manager', 'creator_factory_manager', 'fixed_role']),
    actionKind: z.enum(['approve', 'receive_and_approve', 'subflow']),
    /** Where a return taken at this stage sends the paper. */
    returnTo: z.enum(RETURN_TARGETS as [string, ...string[]]).default('creator'),
    /** This stage needs the approver's signature. */
    requiresSignature: z.boolean().default(false),
    /** Distinct approvers this stage needs before the paper moves (#15). */
    approvalQuorum: z.number().int().min(1).max(20).default(1),
    /** Who beyond the holder may view/edit at this stage (#41). */
    stagePermissions: stagePermissionsSchema,
  })
  .strict()
  .refine((s) => s.actionKind === 'subflow' || s.roleCode !== null || s.assigneeUserId !== null, 'holder');

export const statusInput = z
  .object({
    code: z.string().regex(/^[A-Z0-9_]{1,24}$/),
    nameEn: statusName,
    nameAr: statusName,
  })
  .strict();

export const typeInput = z
  .object({
    nameEn: nameField(80, 2),
    nameAr: nameField(80, 2),
    creatorRoles: z.array(roleCode).min(1),
    amountRequired: z.boolean(),
    minAttachments: z.number().int().min(0).max(20),
    enabled: z.boolean(),
    /** Every approval of this type needs a signature, whatever each stage says. */
    requiresSignature: z.boolean().default(false),
    /** May someone who approved a stage also record the payment? Off by default. */
    allowSelfPayment: z.boolean().default(false),
    /**
     * Which of this type's fields an approver is signing - what an automation may not change once the
     * paper has left draft. Declared by the type, because only the type knows what its paper is about.
     */
    approvalFields: approvalFieldsSchema.optional(),
    /** Named attachment slots: which files this type must carry, each required or optional. */
    attachmentSlots: attachmentSlotsSchema.default([]),
    /** Where each signature prints on this type's form, per role or per named person. */
    signaturePlacements: signaturePlacementsSchema.default([]),
    fields: z.array(fieldSchema).max(30),
    terminalState: z.enum(['APPROVED', 'AT_PURCHASING']),
    steps: z.array(stepInput).min(1).max(15),
    /** The status list shown to everyone, in the order it is shown. Omit it to keep the labels already set. */
    statuses: z.array(statusInput).max(40).default([]),
  })
  .strict();

export type TypeInput = z.infer<typeof typeInput>;

export const createTypeInput = typeInput.extend({ code: z.string().regex(/^[A-Z]{2,6}$/) }).strict();

export interface AdminStep {
  stepNo: number;
  roleCode: string | null;
  assigneeUserId: string | null;
  assigneeName: string | null;
  resolver: string;
  actionKind: string;
  returnTo: string;
  requiresSignature: boolean;
  approvalQuorum: number;
  stagePermissions: StagePermissions;
}

export interface AdminType {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  creatorRoles: string[];
  enabled: boolean;
  minAttachments: number;
  requiresSignature: boolean;
  allowSelfPayment: boolean;
  /** Field keys an approver signs; an automation may set them only while the paper is a draft. */
  approvalFields: string[];
  attachmentSlots: AttachmentSlot[];
  signaturePlacements: SignaturePlacement[];
  formSchema: FormSchema;
  workflowId: string;
  terminalState: string;
  steps: AdminStep[];
  statuses: StatusEntry[];
  inFlight: number;
  /** Demonstration content: a made-up stand-in, never one of the factory's own papers. */
  isDemo: boolean;
}
