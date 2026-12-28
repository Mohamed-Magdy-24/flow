import type { AdminDocType } from '../../../shared/api/types';
import i18next from '../../../i18n';
import '.././DocTypeEditorPage.css';
import { State } from './State';

export function fromType(d: AdminDocType): State {
  return {
    code: d.code, nameEn: d.nameEn, nameAr: d.nameAr, enabled: d.enabled, amountRequired: d.formSchema.amountRequired, minAttachments: d.minAttachments,
    requiresSignature: d.requiresSignature, allowSelfPayment: d.allowSelfPayment, approvalFields: d.approvalFields, terminalState: d.terminalState, creatorRoles: d.creatorRoles,
    attachmentSlots: d.attachmentSlots ?? [],
    signaturePlacements: d.signaturePlacements ?? [],
    steps: d.steps.map((s) => ({ roleCode: s.roleCode, assigneeUserId: s.assigneeUserId ?? null, assigneeName: s.assigneeName ?? null, resolver: s.resolver, actionKind: s.actionKind, returnTo: s.returnTo, requiresSignature: s.requiresSignature, approvalQuorum: s.approvalQuorum ?? 1, stagePermissions: s.stagePermissions })),
    // Built-in fields only carry a translation key, so their labels are filled in from the translations and become editable.
    fields: d.formSchema.fields.map((f) => ({
      ...f,
      labelEn: f.labelEn ?? i18next.t(f.labelKey ?? `custom.${f.key}`, { lng: 'en', defaultValue: f.key }),
      labelAr: f.labelAr ?? i18next.t(f.labelKey ?? `custom.${f.key}`, { lng: 'ar', defaultValue: f.key }),
    })),
    statuses: d.statuses.map((s) => ({ code: s.code, nameEn: s.nameEn, nameAr: s.nameAr })),
  };
}
