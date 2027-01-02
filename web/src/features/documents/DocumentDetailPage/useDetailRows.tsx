import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { DocumentDetail, DocumentStatusEntry, FieldDefinition } from '../../../shared/api/types';
import { appLocale, formatAmount } from '../../../shared/format';
import { DateFieldValue, DateText } from '../../../shared/DateText';
import { StatusBadge } from '../StatusBadge';

/** Detail rows/meta view model: labels, payload formatting and status names resolved before render. */
export function useDetailRows(doc: DocumentDetail, lang: string, fields: FieldDefinition[], allFields: FieldDefinition[]) {
  const { t } = useTranslation();
  // A field label comes from the document type's own field, in the reader's language. The i18n key is
  // only a fallback for the seeded fields; a key nobody translated never reaches the screen.
  const fieldLabel = (key: string): string => {
    const field = fields.find((f) => f.key === key);
    const own = field ? (lang === 'ar' ? field.labelAr ?? field.labelEn : field.labelEn ?? field.labelAr) : undefined;
    if (own) return own;
    return t(field?.labelKey ?? `forms.${doc.typeCode.toLowerCase()}.${key}`, { defaultValue: field?.labelKey && !field.labelKey.startsWith('forms.') ? field.labelKey.replace(/([A-Z])/g, ' $1') : key });
  };
  const rows: [string, ReactNode][] = [
    [t('common.summary'), doc.summary],
    [t('common.amount'), formatAmount(doc.amount, doc.currency, appLocale(lang))],
    [t('common.factory'), doc.siteCode],
    // His 17.7: the paper says, where its figures are, what pays for it.
    [t('documents.custody.row'), doc.custody === true
      ? t('documents.custody.on', { name: doc.custodyHolderName ?? doc.creatorName })
      : t('documents.custody.fromBudget')],
    ...(doc.payment
      ? [
          [t('detail.kind.pay'), doc.payment.reference] as [string, ReactNode],
          [t('detail.paidBy'), doc.payment.paidByName] as [string, ReactNode],
          [t('detail.paidAt'), <DateText value={doc.payment.paidAt} withTime />] as [string, ReactNode],
          ...(doc.payment.note ? [[t('actions.payNote'), doc.payment.note] as [string, ReactNode]] : []),
        ]
      : []),
    ...Object.entries(doc.payload).map(([k, v]): [string, ReactNode] => {
      // A date-typed field stores the raw day. The type's field list is what says it is a date, so the
      // row formats it rather than printing 2026-12-31 beside a formatted Created date.
      const kind = allFields.find((f) => f.key === k)?.type;
      const text = typeof v === 'string' && doc.payload[k] !== undefined ? t(`forms.options.${v}`, { defaultValue: v }) : String(v);
      return [fieldLabel(k), kind === 'date' ? <DateFieldValue value={String(v)} /> : text];
    }),
  ];
  const labelOf = (entry: DocumentStatusEntry): string => {
    const preferred = lang === 'ar' ? entry.nameAr ?? entry.nameEn : entry.nameEn ?? entry.nameAr;
    if (preferred) return preferred;
    return entry.kind === 'stage' && entry.stepNo !== null ? t('docadmin.stage', { n: entry.stepNo }) : t(`status.${entry.code}`, { defaultValue: entry.code });
  };
  const meta: [string, ReactNode][] = [
    [t('common.status'), <StatusBadge key="s" status={doc.status} label={doc.currentStatus ? labelOf(doc.currentStatus) : undefined} />],
    ...(doc.stepRole ? [([t('detail.stage'), `${doc.currentStep ?? '-'} / ${doc.workflowSteps.length} · ${t(`roles.${doc.stepRole}`)}`] as [string, ReactNode])] : []),
    [t('common.type'), t(`docTypes.${doc.typeCode}`, { defaultValue: doc.typeCode })],
    [t('common.factory'), doc.siteCode],
    [t('detail.createdAt'), <DateText value={doc.createdAt} withTime />],
    [t('common.version'), String(doc.revision)],
  ].map((row): [string, ReactNode] => [String(row[0]), row[1]]);
  const fieldsLeftOut = (doc.fieldsLeftOut ?? []).map((key) => {
    const own = allFields.find((f) => f.key === key);
    const label = own ? (lang === 'ar' ? own.labelAr ?? own.labelEn : own.labelEn ?? own.labelAr) : undefined;
    return label ?? fieldLabel(key);
  });
  return { rows, meta, labelOf, fieldsLeftOut };
}
