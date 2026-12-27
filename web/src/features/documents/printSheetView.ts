import type { TFunction } from 'i18next';
import type { PrintSheet } from '../../shared/api/types';

export interface PrintFieldView { key: string; label: string; value: string }
export interface PrintStepView {
  stepNo: number; role: string; decidedBy: string; decision: string;
  decidedAt: string | null; signatureImage: string | null; skipped: boolean;
}
export type PrintSignature = PrintSheet['signatures'][number];

/** Print-sheet view model: entered stages, field labels and signature placement resolved before render. */
export function printSheetView(sheet: PrintSheet, ar: boolean, t: TFunction) {
  const { detail, typeNameEn, typeNameAr, fields: definitions, signatures, signaturePlacements = [] } = sheet;
  const roleOf = (stepNo: number) => {
    const w = detail.workflowSteps.find((x) => x.stepNo === stepNo);
    return w?.assigneeName ?? w?.roleCode ?? '';
  };
  const decidedAt = (stepNo: number) => [...detail.steps].filter((s) => s.step_no === stepNo).sort((a, b) => b.revision - a.revision)[0];
  const entered = new Set(detail.steps.map((s) => s.step_no));
  if (detail.currentStep !== null) entered.add(detail.currentStep);
  const lastEntered = entered.size ? Math.max(...entered) : 0;
  const printedSteps = detail.workflowSteps.filter((w) => entered.has(w.stepNo) || (w.stepNo < lastEntered && w.stepNo > 0));
  const anchorOf = (sig: PrintSignature): string =>
    signaturePlacements.find((pl) => pl.subjectKind === 'person' && pl.userId === sig.signerUserId)?.anchor
    ?? signaturePlacements.find((pl) => pl.subjectKind === 'role' && pl.roleCode === sig.signerRoleCode)?.anchor
    ?? 'approvals';
  const placedAt = (anchor: string) => signatures.filter((sig) => anchorOf(sig) === anchor);
  const signatureOf = (stepNo: number) => {
    const sig = signatures.find((s) => s.stepNo === stepNo);
    return sig && anchorOf(sig) === 'approvals' ? sig.dataUrl : null;
  };
  const fields: PrintFieldView[] = Object.entries(detail.payload).map(([key, value]) => {
    const definition = definitions.find((f) => f.key === key);
    const label = definition
      ? (ar ? definition.labelAr ?? definition.labelEn : definition.labelEn ?? definition.labelAr) ?? t(definition.labelKey, { defaultValue: definition.key })
      : t(`forms.${detail.typeCode.toLowerCase()}.${key}`, { defaultValue: key });
    return { key, label, value: typeof value === 'string' ? t(`forms.options.${value}`, { defaultValue: value }) : String(value ?? '') };
  });
  const steps: PrintStepView[] = printedSteps.map((w) => {
    const done = decidedAt(w.stepNo);
    const skipped = !entered.has(w.stepNo);
    return {
      stepNo: w.stepNo,
      role: t(`roles.${roleOf(w.stepNo)}`, { defaultValue: roleOf(w.stepNo) }),
      decidedBy: skipped ? '—' : (done?.assignee_name ?? '—'),
      decision: skipped ? t('print.skipped') : done?.decision ? t(`print.decisionKind.${done.decision}`, { defaultValue: done.decision }) : t('print.pending'),
      decidedAt: done?.decided_at ?? null,
      signatureImage: signatureOf(w.stepNo),
      skipped,
    };
  });
  return {
    detail,
    typeName: ar ? typeNameAr : typeNameEn,
    siteName: ar ? detail.siteNameAr : detail.siteNameEn,
    statusLabel: (ar ? detail.currentStatus?.nameAr : detail.currentStatus?.nameEn) ?? t(`status.${detail.status}`, { defaultValue: detail.status }),
    fields, steps, placedAt,
  };
}
