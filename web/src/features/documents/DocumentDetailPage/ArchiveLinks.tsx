

import { useQuery } from '@tanstack/react-query';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Card } from '../../../design-system/components';

import { queries } from '../../../shared/api/queries';

import { DateFieldValue } from '../../../shared/DateText';

export function ArchiveLinks({ documentId }: { documentId: string }) {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['archive-by-document', documentId], queryFn: () => queries.archiveByDocument(documentId) });
  const items = query.data?.items ?? [];
  if (items.length === 0) return null;
  return (
    <Card>
      <h3 className="card__title">{t('archive.relatedRecords')}</h3>
      <ul style={{ margin: 0, paddingInline: 'var(--space-4)', display: 'grid', gap: 'var(--space-2)' }}>
        {items.map((i) => (
          <li key={i.id}>
            <Link to={`/archive?open=${i.id}`}>{i.title}</Link>
            <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}> · <bdi>{i.typeCode}</bdi>{i.referenceNo ? <> · <bdi>{i.referenceNo}</bdi></> : null} · <DateFieldValue value={i.docDate} /></span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
