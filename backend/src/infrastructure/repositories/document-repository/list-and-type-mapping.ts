import type pg from 'pg';
import { readAttachmentSlots, readSignaturePlacements } from '../../../domain/paper-form.js';
import type { DocumentStatus } from '../../../domain/document-state.js';
import type { DocumentTypeRow } from './transition-writes-and-rows.js';

export interface ListItem {
  id: string;
  /** The paper's scope, so the reader's field rules can be read for this row. */
  siteId: string;
  docTypeId: string;
  departmentId: string | null;
  onBehalf?: boolean;
  number: string | null;
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  summary: string;
  amount: string | null;
  currency: string | null;
  status: DocumentStatus;
  currentStep: number | null;
  stepRole: string | null;
  stepTotal: number | null;
  stepSlaHours: number | null;
  stepAssignedAt: Date | null;
  /** The deadline the paper stands under now, when it has one. */
  deadlineDueAt: Date | null;
  version: number;
  updatedAt: Date;
  siteCode: string;
  creatorName: string;
  creatorPublicId: string;
  creatorUserId: string;
  creatorHasAvatar: boolean;
  /** The keys this reader was not given, by name, so a shorter row says what it left out. */
  fieldsLeftOut?: string[];
}

export const mapItem = (r: pg.QueryResultRow): ListItem => ({
  id: r.id,
  siteId: r.site_id,
  docTypeId: r.doc_type_id,
  departmentId: r.department_id ?? null,
  onBehalf: r.on_behalf ?? false,
  number: r.number,
  typeCode: r.type_code,
  typeNameEn: r.type_name_en,
  typeNameAr: r.type_name_ar,
  summary: r.summary,
  amount: r.amount,
  currency: r.currency,
  status: r.status,
  currentStep: r.current_step,
  stepRole: r.step_role,
  stepTotal: r.step_total ?? null,
  stepSlaHours: r.step_sla_hours ?? null,
  stepAssignedAt: r.step_assigned_at ?? null,
  deadlineDueAt: r.deadline_due_at ?? null,
  version: r.version,
  updatedAt: r.updated_at,
  siteCode: r.site_code,
  creatorName: r.creator_name,
  creatorPublicId: r.creator_public_id,
  creatorUserId: r.creator_user_id,
  creatorHasAvatar: r.creator_has_avatar,
});

export interface DetailNames {
  typeCode: string;
  siteCode: string;
  siteNameEn: string;
  siteNameAr: string;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  creatorName: string;
  creatorPublicId: string;
  creatorHasAvatar: boolean;
  stepRole: string | null;
  createdAt: Date;
  /** His 17.7: whose custody the paper is on, when the uploader chose custody. */
  custodyHolderName: string | null;
}

export function mapType(r: pg.QueryResultRow): DocumentTypeRow {
  return {
    id: r.id,
    code: r.code,
    nameEn: r.name_en,
    nameAr: r.name_ar,
    numberingPrefix: r.numbering_prefix,
    workflowId: r.workflow_id,
    creatorRoles: r.creator_roles,
    formSchema: r.form_schema,
    minAttachments: r.min_attachments ?? 0,
    requiresSignature: r.requires_signature ?? false,
    allowSelfPayment: r.allow_self_payment ?? false,
    attachmentSlots: readAttachmentSlots(r.attachment_slots),
    signaturePlacements: readSignaturePlacements(r.signature_placements),
  };
}
