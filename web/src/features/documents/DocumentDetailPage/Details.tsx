import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../../../design-system/components';
import { Avatar } from '../../../design-system/components/Avatar/Avatar';
import type { DocumentDetail, FieldDefinition } from '../../../shared/api/types';
import { DateText } from '../../../shared/DateText';
import { FieldsNotShared } from '../FieldsNotShared';
import { useDetailRows } from './useDetailRows';

function DetailRowsCard({ rows, fieldsLeftOut }: { rows: [string, ReactNode][]; fieldsLeftOut: string[] }) {
  return <Card>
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
    <FieldsNotShared names={fieldsLeftOut} />
  </Card>;
}

function DetailStatusCard({ doc, labelOf }: { doc: DocumentDetail; labelOf: (entry: DocumentDetail['statuses'][number]) => string }) {
  const { t } = useTranslation();
  return <Card title={t('detail.statusList')}>
    <ol className="status-flow">
      {doc.statuses.map((entry) => (
        <li key={entry.code} className={entry.code === doc.currentStatus?.code ? 'status-flow__item status-flow__item--current' : 'status-flow__item'}>
          {labelOf(entry)}
        </li>
      ))}
    </ol>
  </Card>;
}

function DetailOverviewCard({ doc, meta }: { doc: DocumentDetail; meta: [string, ReactNode][] }) {
  const { t } = useTranslation();
  return <Card title={t('detail.overview')}>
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
  </Card>;
}

export function Details({ doc, lang, fields, allFields }: { doc: DocumentDetail; lang: string; fields: FieldDefinition[]; allFields: FieldDefinition[] }) {
  const { rows, meta, labelOf, fieldsLeftOut } = useDetailRows(doc, lang, fields, allFields);
  return (
    <div className="detail-grid">
      <DetailRowsCard rows={rows} fieldsLeftOut={fieldsLeftOut} />
      <DetailStatusCard doc={doc} labelOf={labelOf} />
      <DetailOverviewCard doc={doc} meta={meta} />
    </div>
  );
}
