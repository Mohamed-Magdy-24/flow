import { DEFAULT_APPROVAL_FIELDS, invalidApprovalField } from '../../domain/approval-fields.js';
import type pg from 'pg';
import { invalid } from '../../shared/errors.js';
import { type ConfigCycle, type ConfigurationFile } from '../../domain/configuration-file.js';
import type { TransferChange, TransferEntity } from '../../infrastructure/repositories/config-transfer-repository.js';
import { ConfigurationImportService } from './part_0.js';
import { sameStatuses, canonicalJson } from './part_4.js';

const __proto_ConfigurationImportService_applyDocumentTypes: ConfigurationImportService['applyDocumentTypes'] = async function(this: ConfigurationImportService, tx: pg.PoolClient, file: ConfigurationFile, cycles: Map<string, { id: string; steps: ConfigCycle['steps'] }>, record: (entity: TransferEntity, key: string, action: TransferChange['action'], detail?: Record<string, unknown>) => void, warnings: string[]) {
    const existing = new Map<string, { id: string; workflowId: string; nameEn: string; nameAr: string; prefix: string; enabled: boolean; creatorRoles: string[]; minAttachments: number; requiresSignature: boolean; allowSelfPayment: boolean; approvalFields: string[]; attachmentSlots: unknown; signaturePlacements: unknown; formSchema: unknown }>();
    for (const x of (await tx.query('SELECT id, code, workflow_id, name_en, name_ar, numbering_prefix, enabled, creator_roles, min_attachments, requires_signature, allow_self_payment, approval_fields, attachment_slots, signature_placements, form_schema FROM document_types')).rows) {
      existing.set(x.code as string, {
        id: x.id as string,
        workflowId: x.workflow_id as string,
        nameEn: x.name_en as string,
        nameAr: x.name_ar as string,
        prefix: x.numbering_prefix as string,
        enabled: x.enabled as boolean,
        creatorRoles: (x.creator_roles as string[]) ?? [],
        minAttachments: x.min_attachments as number,
        requiresSignature: x.requires_signature as boolean,
        allowSelfPayment: x.allow_self_payment as boolean,
        approvalFields: x.approval_fields as string[],
        attachmentSlots: x.attachment_slots ?? [],
        signaturePlacements: x.signature_placements ?? [],
        formSchema: x.form_schema,
      });
    }
    const byCode = new Map<string, string>();
    for (const [code, value] of existing) byCode.set(code, value.id);

    for (const type of file.documentTypes) {
      const cycle = cycles.get(type.cycleCode);
      if (!cycle) {
        warnings.push(`Document type ${type.code} skipped: the file has no cycle ${type.cycleCode}`);
        record('document_type', type.code, 'skipped', { reason: 'unknown cycle' });
        continue;
      }
      const workflowId = cycle.id;
      const statusList = this.statusListFor(type, cycle.steps, warnings);
      const formSchema = JSON.stringify(type.formSchema);
      const current = existing.get(type.code);
      const approvalFields = type.approvalFields ?? current?.approvalFields ?? DEFAULT_APPROVAL_FIELDS;
      const attachmentSlots = type.attachmentSlots ?? current?.attachmentSlots ?? [];
      const signaturePlacements = type.signaturePlacements
        ? await Promise.all(type.signaturePlacements.map(async (pl) => ({
            subjectKind: pl.subjectKind,
            roleCode: pl.roleCode,
            userId: pl.userEmail ? await this.userIdForEmail(tx, pl.userEmail) : null,
            anchor: pl.anchor,
          })))
        : (current?.signaturePlacements ?? []);
      if (invalidApprovalField(approvalFields, type.formSchema.fields)) {
        throw invalid('Approval fields must name fields on this type', { approvalFields: 'unknown_field' });
      }
      if (!current) {
        const r = await tx.query(
          `INSERT INTO document_types (code, name_en, name_ar, numbering_prefix, workflow_id, creator_roles, form_schema, enabled, min_attachments, requires_signature, allow_self_payment, approval_fields, attachment_slots, signature_placements)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id`,
          [type.code, type.nameEn, type.nameAr, type.numberingPrefix, workflowId, type.creatorRoles, formSchema, type.enabled, type.minAttachments, type.requiresSignature, type.allowSelfPayment, approvalFields, JSON.stringify(attachmentSlots), JSON.stringify(signaturePlacements)],
        );
        const id = r.rows[0].id as string;
        await this.statuses.replace(tx, id, statusList);
        byCode.set(type.code, id);
        record('document_type', type.code, 'created');
        continue;
      }
      const storedStatuses = await this.statuses.forType(tx, current.id);
      const statusesChanged = !sameStatuses(storedStatuses, statusList);
      const fields: string[] = [];
      if (current.nameEn !== type.nameEn) fields.push('nameEn');
      if (current.nameAr !== type.nameAr) fields.push('nameAr');
      if (current.prefix !== type.numberingPrefix) fields.push('numberingPrefix');
      if (current.workflowId !== workflowId) fields.push('cycle');
      if (current.enabled !== type.enabled) fields.push('enabled');
      if (current.creatorRoles.join(',') !== [...type.creatorRoles].join(',')) fields.push('creatorRoles');
      if (current.minAttachments !== type.minAttachments) fields.push('minAttachments');
      if (current.requiresSignature !== type.requiresSignature) fields.push('requiresSignature');
      if (current.allowSelfPayment !== type.allowSelfPayment) fields.push('allowSelfPayment');
      if (current.approvalFields.join(',') !== [...approvalFields].join(',')) fields.push('approvalFields');
      if (canonicalJson(current.attachmentSlots) !== canonicalJson(attachmentSlots)) fields.push('attachmentSlots');
      if (canonicalJson(current.signaturePlacements) !== canonicalJson(signaturePlacements)) fields.push('signaturePlacements');
      if (canonicalJson(current.formSchema) !== canonicalJson(type.formSchema)) fields.push('fields');
      if (statusesChanged) fields.push('statuses');
      if (fields.length === 0) {
        record('document_type', type.code, 'unchanged');
        continue;
      }
      await tx.query(
        `UPDATE document_types SET name_en = $2, name_ar = $3, numbering_prefix = $4, workflow_id = $5, creator_roles = $6, form_schema = $7,
           enabled = $8, min_attachments = $9, requires_signature = $10, allow_self_payment = $11, approval_fields = $12,
           attachment_slots = $13, signature_placements = $14 WHERE id = $1`,
        [current.id, type.nameEn, type.nameAr, type.numberingPrefix, workflowId, type.creatorRoles, formSchema, type.enabled, type.minAttachments, type.requiresSignature, type.allowSelfPayment, approvalFields, JSON.stringify(attachmentSlots), JSON.stringify(signaturePlacements)],
      );
      if (statusesChanged) await this.statuses.replace(tx, current.id, statusList);
      record('document_type', type.code, 'updated', { fields });
    }
    return byCode;
  };
try { ConfigurationImportService.prototype.applyDocumentTypes = __proto_ConfigurationImportService_applyDocumentTypes; } catch { queueMicrotask(() => { ConfigurationImportService.prototype.applyDocumentTypes = __proto_ConfigurationImportService_applyDocumentTypes; }); }
