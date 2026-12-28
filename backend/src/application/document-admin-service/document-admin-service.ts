import { __DocumentAdminService_update as __delegate_DocumentAdminService_update } from './type-update-and-inputs.js';
import { DEFAULT_APPROVAL_FIELDS, invalidApprovalField } from '../../domain/approval-fields.js';
import { invalidPlacementAnchor, readAttachmentSlots, readSignaturePlacements } from '../../domain/paper-form.js';
import type pg from 'pg';
import { z } from 'zod';
import { conflict, forbidden, invalid } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { can } from '../../domain/capabilities.js';
import { RoleRepository } from '../../infrastructure/repositories/role-repository.js';
import { defaultStatuses, labelStatuses, type StatusEntry } from '../../domain/document-statuses.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { DocumentStatusRepository } from '../../infrastructure/repositories/document-status-repository.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { CreationNoticeService } from '../creation-notice-service.js';
import type { CanvasService } from '../canvas-service.js';
import { createTypeInput } from './type-update-and-inputs.js';
import type { AdminType, TypeInput } from './type-update-and-inputs.js';

export class DocumentAdminService {
constructor(
     readonly pool: pg.Pool,
     readonly audit: AuditRepository,
     readonly statuses: DocumentStatusRepository,
     readonly notices: CreationNoticeService,
    /** Present in the running app: a new type gets its canvas here, not only in the backfill. */
     readonly canvases?: CanvasService,
  ) {}
 require(p: Principal): void {
    if (!can(p, 'admin.documentTypes')) throw forbidden('Only the CFO, the GM or the Administrator can manage document types');
  }
async list(p: Principal): Promise<AdminType[]> {
    this.require(p);
    return this.load(this.pool);
  }
 async load(db: pg.Pool | pg.PoolClient, onlyId?: string): Promise<AdminType[]> {
    const r = await db.query(
      `SELECT t.*, w.terminal_state,
              (SELECT count(*)::int FROM documents d WHERE d.doc_type_id = t.id AND d.status IN ('IN_REVIEW','RETURNED','RETURNED_TO_ADMIN','AT_PURCHASING')) AS in_flight,
              COALESCE((SELECT json_agg(json_build_object('stepNo', ws.step_no, 'roleCode', ws.role_code, 'assigneeUserId', ws.assignee_user_id,
                                                          'assigneeName', au.full_name, 'resolver', ws.resolver, 'actionKind', ws.action_kind,
                                                          'returnTo', ws.return_to, 'requiresSignature', ws.requires_signature, 'approvalQuorum', ws.approval_quorum,
                                                          'stagePermissions', json_build_object('viewRoleCodes', ws.view_role_codes, 'editRoleCodes', ws.edit_role_codes,
                                                                                               'viewUserIds', ws.view_user_ids, 'editUserIds', ws.edit_user_ids)) ORDER BY ws.step_no)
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
 async checkRoles(input: TypeInput): Promise<void> {
    const codes = [...new Set([...input.creatorRoles, ...input.steps.map((s) => s.roleCode).filter((c): c is string => c !== null),
      ...input.steps.flatMap((s) => [...s.stagePermissions.viewRoleCodes, ...s.stagePermissions.editRoleCodes]),
      ...input.signaturePlacements.map((pl) => pl.roleCode).filter((c): c is string => c !== null)])];
    const catalogue = await new RoleRepository().mapByCodes(this.pool, codes);
    if (!codes.every((c) => catalogue.get(c)?.active)) throw invalid('Unknown role code', { steps: 'unknown_role' });
    const people = [...new Set([...input.steps.map((s) => s.assigneeUserId), ...input.signaturePlacements.map((pl) => pl.userId),
      ...input.steps.flatMap((s) => [...s.stagePermissions.viewUserIds, ...s.stagePermissions.editUserIds])]
      .filter((id): id is string => id !== null))];
    if (people.length > 0) {
      const found = await this.pool.query("SELECT count(*)::int AS n FROM users WHERE id = ANY($1::uuid[]) AND status = 'active'", [people]);
      if (found.rows[0].n !== people.length) throw invalid('A named person on this cycle does not exist or is not active', { steps: 'unknown_person' });
    }
  }
 checkContent(input: TypeInput): void {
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
      if (s.assigneeUserId && s.approvalQuorum > 1) throw invalid('A stage given to one named person cannot need a quorum', { steps: 'quorum' });
      if (s.actionKind === 'subflow' && s.approvalQuorum > 1) throw invalid('A subflow stage is decided by its linked paper, not a quorum', { steps: 'quorum' });
      if (s.assigneeUserId && s.resolver !== 'fixed_role') throw invalid('A stage given to a named person does not route by manager', { steps: 'resolver' });
      if (s.resolver === 'creator_department_manager' && s.roleCode !== 'dept_manager') throw invalid('Department-manager routing needs the dept_manager role', { steps: 'resolver' });
      if (s.resolver === 'creator_factory_manager' && s.roleCode !== 'factory_manager') throw invalid('Factory-manager routing needs the factory_manager role', { steps: 'resolver' });
    });
    if (invalidPlacementAnchor(input.signaturePlacements, input.fields)) {
      throw invalid('A signature placement must name the header, the footer, the approvals table, or a field of this form', { signaturePlacements: 'unknown_anchor' });
    }
  }
 statusList(input: TypeInput, existing: readonly StatusEntry[] = []): StatusEntry[] {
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
 async insertWorkflow(tx: pg.PoolClient, code: string, name: string, input: TypeInput): Promise<string> {
    const w = await tx.query('INSERT INTO workflows (code, name, terminal_state) VALUES ($1,$2,$3) RETURNING id', [code, name, input.terminalState]);
    const wfId = w.rows[0].id as string;
    for (const [i, s] of input.steps.entries()) {
      await tx.query(
        `INSERT INTO workflow_steps (workflow_id, step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature, approval_quorum,
                                     view_role_codes, edit_role_codes, view_user_ids, edit_user_ids)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [wfId, i + 1, s.assigneeUserId ? null : s.roleCode, s.assigneeUserId, s.resolver, s.actionKind, s.returnTo, s.requiresSignature, s.approvalQuorum,
         [...s.stagePermissions.viewRoleCodes], [...s.stagePermissions.editRoleCodes],
         [...s.stagePermissions.viewUserIds], [...s.stagePermissions.editUserIds]],
      );
    }
    return wfId;
  }

  update(p: Principal, id: string, input: TypeInput): Promise<{ newWorkflowVersion: boolean }> { return __delegate_DocumentAdminService_update.call(this, p, id, input); }
}

