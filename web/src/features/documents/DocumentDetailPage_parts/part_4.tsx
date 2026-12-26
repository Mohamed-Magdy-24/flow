import { iso } from '../../../shared/bidi';
import { PaperCard } from '../../tracking/PaperCard';
import { MovementsCard } from '../../tracking/MovementsCard';
import { FlowView } from '.././FlowView';
import { CycleMap } from '.././CycleMap';
import { LiveCycleGraph } from '.././LiveCycleGraph';
import { FieldsNotShared } from '.././FieldsNotShared';
import { LinkedPapersCard } from '.././LinkedPapersCard';
import { useWaited } from '../../tracking/TrackingPage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useAuth } from '../../../shared/auth/AuthContext';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, SkeletonRows, Table, Tabs, Textarea, useToast, type Column } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { api, ApiError, downloadFile, fetchBlobUrl } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { DocumentDetail, DocumentStatusEntry, FieldDefinition } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { appLocale, formatAmount } from '../../../shared/format';
import { DateFieldValue, DateText } from '../../../shared/DateText';
import { Badge } from '../../../design-system/components';
import { StatusBadge } from '.././StatusBadge';
import { Avatar } from '../../../design-system/components/Avatar/Avatar';
import '.././DocumentDetailPage.css';
import { AttachmentsPanel } from '.././AttachmentsPanel';
import { ChatPanel } from '.././ChatPanel';
import { PersonSelect } from '.././PersonSelect';
import { DEFAULT_SIGNATURE_MAX_BYTES, SignaturePad, type SignatureValue } from '.././SignaturePad';
import { OpenReceiptsCard } from '.././OpenReceiptsCard';
import { ReferencesCard, SystemUpdates } from '.././ReferenceCard';

export function Details({ doc, lang, fields, allFields }: { doc: DocumentDetail; lang: string; fields: FieldDefinition[]; allFields: FieldDefinition[] }) {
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
  return (
    <div className="detail-grid">
      <Card>
        <dl style={{ display: 'grid', gridTemplateColumns: 'minmax(8rem, 14rem) 1fr', gap: 'var(--space-3) var(--space-5)', margin: 0 }}>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: 'contents' }}>
              <dt style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{k}</dt>
              <dd style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{v}</dd>
            </div>
          ))}
        </dl>
        {/* A field a rule hides is absent from the payload, which reads like a field nobody filled in.
            The paper says which ones were withheld, by the name a person knows them by. */}
        <FieldsNotShared
          names={(doc.fieldsLeftOut ?? []).map((key) => {
            const own = allFields.find((f) => f.key === key);
            const label = own ? (lang === 'ar' ? own.labelAr ?? own.labelEn : own.labelEn ?? own.labelAr) : undefined;
            return label ?? fieldLabel(key);
          })}
        />
      </Card>
      <Card title={t('detail.statusList')}>
        <ol className="status-flow">
          {doc.statuses.map((entry) => (
            <li key={entry.code} className={entry.code === doc.currentStatus?.code ? 'status-flow__item status-flow__item--current' : 'status-flow__item'}>
              {labelOf(entry)}
            </li>
          ))}
        </ol>
      </Card>
      <Card title={t('detail.overview')}>
        <div className="detail-author">
          <Avatar name={doc.creatorName} userId={doc.creatorId} hasPhoto={doc.creatorHasAvatar} />
          <div>
            <div className="detail-author__name">{doc.creatorName}</div>
            <div className="detail-author__meta">{doc.creatorPublicId ? `${doc.creatorPublicId} · ` : ''}{t('detail.createdAt')} · <DateText value={doc.createdAt} withTime /></div>
          </div>
        </div>
        <hr className="detail-divider" />
        <dl className="detail-meta">
          {meta.map(([k, v], i) => (
            <div key={i}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
