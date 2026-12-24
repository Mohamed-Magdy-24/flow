import { DEFAULT_APPROVAL_FIELDS, approvalFieldsSchema, invalidApprovalField } from '../domain/approval-fields.js';
import {
  attachmentSlotsSchema,
  invalidPlacementAnchor,
  readAttachmentSlots,
  readSignaturePlacements,
  signaturePlacementsSchema,
  type AttachmentSlot,
  type SignaturePlacement,
} from '../domain/paper-form.js';
import type pg from 'pg';
import { z } from 'zod';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { type Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import { fieldSchema, type FormSchema } from '../domain/form-schema.js';
import { defaultStatuses, labelStatuses, type StatusEntry } from '../domain/document-statuses.js';
import { RETURN_TARGETS } from '../domain/workflow.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DocumentStatusRepository } from '../infrastructure/repositories/document-status-repository.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { CreationNoticeService } from './creation-notice-service.js';
import type { CanvasService } from './canvas-service.js';

/** A catalogue code's shape; existence is checked against the roles table where the type is saved. */
const roleCode = z.string().regex(/^[a-z][a-z0-9_]{1,59}$/, 'unknown role');
const statusName = z.string().trim().max(80).nullable().optional();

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
    nameEn: z.string().trim().min(2).max(80),
    nameAr: z.string().trim().min(2).max(80),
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

/** CFO/GM administration of document types and their approval cycles. */
export class DocumentAdminService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly statuses: DocumentStatusRepository,
    private readonly notices: CreationNoticeService,
    /** Present in the running app: a new type gets its canvas here, not only in the backfill. */
    private readonly canvases?: CanvasService,
  ) {}

  private require(p: Principal): void {
    if (!can(p, 'admin.documentTypes')) throw forbidden('Only the CFO, the GM or the Administrator can manage document types');
  }

  async list(p: Principal): Promise<AdminType[]> {
    this.require(p);
    return this.load(this.pool);
  }

  private async load(db: pg.Pool | pg.PoolClient, onlyId?: string): Promise<AdminType[]> {
    const r = await db.query(
      `SELECT t.*, w.terminal_state,
              (SELECT count(*)::int FROM documents d WHERE d.doc_type_id = t.id AND d.status IN ('IN_REVIEW','RETURNED','RETURNED_TO_ADMIN','AT_PURCHASING')) AS in_flight,
              COALESCE((SELECT json_agg(json_build_object('stepNo', ws.step_no, 'roleCode', ws.role_code, 'assigneeUserId', ws.assignee_user_id,
                                                          'assigneeName', au.full_name, 'resolver', ws.resolver, 'actionKind', ws.action_kind,
                                                          'returnTo', ws.return_to, 'requiresSignature', ws.requires_signature) ORDER BY ws.step_no)
                        FROM workflow_steps ws LEFT JOIN users au ON au.id = ws.assignee_user_id
                        WHERE ws.workflow_id = t.workflow_id), '[]'::json) AS steps
       FROM document_types t JOIN workflows w ON w.id = t.workflow_id
       WHERE ($1::uuid IS NULL OR t.id = $1)
       ORDER BY t.code`,
      [onlyId ?? null],
    );
    const byType = await this.statuses.all(db);
    return r.rows.map((x) => ({
      id: x.id,
      code: x.code,
      nameEn: x.name_en,
      nameAr: x.name_ar,
      creatorRoles: x.creator_roles,
      enabled: x.enabled,
      minAttachments: x.min_attachments,
      requiresSignature: x.requires_signature,
      allowSelfPayment: x.allow_self_payment,
      approvalFields: x.approval_fields as string[],
      attachmentSlots: readAttachmentSlots(x.attachment_slots),
      signaturePlacements: readSignaturePlacements(x.signature_placements),
      formSchema: x.form_schema,
      workflowId: x.workflow_id,
      terminalState: x.terminal_state,
      steps: x.steps,
      statuses: byType.get(x.id as string) ?? [],
      inFlight: x.in_flight,
      isDemo: x.is_demo === true,
    }));
  }

  /** Step and creator roles must be active catalogue roles (migration 091), not merely well-formed codes. */
  private async checkRoles(input: TypeInput): Promise<void> {
    const codes = [...new Set([...input.creatorRoles, ...input.steps.map((s) => s.roleCode).filter((c): c is string => c !== null),
      ...input.signaturePlacements.map((pl) => pl.roleCode).filter((c): c is string => c !== null)])];
    const catalogue = await new RoleRepository().mapByCodes(this.pool, codes);
    if (!codes.every((c) => catalogue.get(c)?.active)) throw invalid('Unknown role code', { steps: 'unknown_role' });
    const people = [...new Set([...input.steps.map((s) => s.assigneeUserId), ...input.signaturePlacements.map((pl) => pl.userId)]
      .filter((id): id is string => id !== null))];
    if (people.length > 0) {
      const found = await this.pool.query("SELECT count(*)::int AS n FROM users WHERE id = ANY($1::uuid[]) AND status = 'active'", [people]);
      if (found.rows[0].n !== people.length) throw invalid('A named person on this cycle does not exist or is not active', { steps: 'unknown_person' });
    }
  }

  private checkContent(input: TypeInput): void {
    const keys = new Set<string>();
    for (const f of input.fields) {
      if (keys.has(f.key)) throw invalid('Duplicate field key', { fields: 'duplicate' });
      keys.add(f.key);
      if (f.type === 'select' && (f.options ?? []).length === 0) throw invalid('A select field needs options', { fields: 'options' });
    }
    if (input.approvalFields && invalidApprovalField(input.approvalFields, input.fields)) {
      throw invalid('Approval fields must name fields on this type', { approvalFields: 'unknown_field' });
    }
    input.steps.forEach((s) => {
      if (s.assigneeUserId && s.resolver !== 'fixed_role') throw invalid('A stage given to a named person does not route by manager', { steps: 'resolver' });
      if (s.resolver === 'creator_department_manager' && s.roleCode !== 'dept_manager') throw invalid('Department-manager routing needs the dept_manager role', { steps: 'resolver' });
      if (s.resolver === 'creator_factory_manager' && s.roleCode !== 'factory_manager') throw invalid('Factory-manager routing needs the factory_manager role', { steps: 'resolver' });
    });
    if (invalidPlacementAnchor(input.signaturePlacements, input.fields)) {
      throw invalid('A signature placement must name the header, the footer, the approvals table, or a field of this form', { signaturePlacements: 'unknown_anchor' });
    }
  }

  /** The status list for a cycle: one per stage plus the states a document can end in, with the labels the caller sent. */
  private statusList(input: TypeInput, existing: readonly StatusEntry[] = []): StatusEntry[] {
    const defaults = defaultStatuses(input.steps.map((_, i) => ({ stepNo: i + 1 })));
    return labelStatuses(defaults, input.statuses, existing);
  }

  async create(p: Principal, input: z.infer<typeof createTypeInput>): Promise<{ id: string }> {
    this.require(p);
    this.checkContent(input);
    await this.checkRoles(input);
    const statusList = this.statusList(input);
    const made = await withTransaction(this.pool, async (tx) => {
      const exists = await tx.query('SELECT 1 FROM document_types WHERE code = $1', [input.code]);
      if (exists.rows.length) throw conflict('A document type with this code already exists');
      const wfId = await this.insertWorkflow(tx, `${input.code}_1`, input.nameEn, input);
      const r = await tx.query(
        `INSERT INTO document_types (code, name_en, name_ar, numbering_prefix, workflow_id, creator_roles, form_schema, enabled, min_attachments, requires_signature, allow_self_payment, approval_fields, attachment_slots, signature_placements)
         VALUES ($1,$2,$3,$1,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
        [input.code, input.nameEn, input.nameAr, wfId, input.creatorRoles, JSON.stringify({ amountRequired: input.amountRequired, fields: input.fields }), input.enabled, input.minAttachments, input.requiresSignature, input.allowSelfPayment, input.approvalFields ?? DEFAULT_APPROVAL_FIELDS, JSON.stringify(input.attachmentSlots), JSON.stringify(input.signaturePlacements)],
      );
      await this.statuses.replace(tx, r.rows[0].id, statusList);
      // The people whose work the new cycle describes hear about it once, when it is added.
      await this.notices.cycleCreated(tx, { code: input.code, name: input.nameEn, steps: input.steps });
      await this.audit.append(tx, { actorId: p.id, entity: 'document_type', entityId: r.rows[0].id, action: 'create', before: null, after: { code: input.code, steps: input.steps.length, statuses: statusList.length } });
      return { id: r.rows[0].id };
    });
    await this.canvases?.ensureTypeCanvas(made.id);
    // The cycle the type was created with gets its cards too, so the cycles list and the editor agree.
    const wf = await this.pool.query('SELECT workflow_id FROM document_types WHERE id = $1', [made.id]);
    const workflowId = wf.rows[0]?.workflow_id as string | undefined;
    if (workflowId) await this.canvases?.ensureCycleCanvas(workflowId);
    return made;
  }

  /** Changing the cycle makes a new workflow version; documents already in review keep the cycle they started with. */
  async update(p: Principal, id: string, input: TypeInput): Promise<{ newWorkflowVersion: boolean }> {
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
            s.requiresSignature === input.steps[i]!.requiresSignature,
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
  }

  private async insertWorkflow(tx: pg.PoolClient, code: string, name: string, input: TypeInput): Promise<string> {
    const w = await tx.query('INSERT INTO workflows (code, name, terminal_state) VALUES ($1,$2,$3) RETURNING id', [code, name, input.terminalState]);
    const wfId = w.rows[0].id as string;
    for (const [i, s] of input.steps.entries()) {
      await tx.query(
        'INSERT INTO workflow_steps (workflow_id, step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [wfId, i + 1, s.assigneeUserId ? null : s.roleCode, s.assigneeUserId, s.resolver, s.actionKind, s.returnTo, s.requiresSignature],
      );
    }
    return wfId;
  }
}
