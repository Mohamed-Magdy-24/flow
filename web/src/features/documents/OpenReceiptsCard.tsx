import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { formatDateTime } from '../../shared/format';
import { iso } from '../../shared/bidi';
import './OpenReceiptsCard.css';

/**
 * Who opened this paper, and when. The GM, the CFO and the finance team each leave a receipt when
 * they open it and see the others', so a paper nobody opened is visible as such.
 */
export function OpenReceiptsCard({ documentId, lang }: { documentId: string; lang: string }) {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['document-opens', documentId], queryFn: () => queries.documentOpens(documentId) });
  const items = query.data?.items ?? [];
  return (
    <Card>
      <h3 className="card__title">{t('receipts.title')}</h3>
      <p className="receipts__body">{t('receipts.body')}</p>
      {items.length === 0 ? (
        <EmptyState title={t('receipts.empty')} />
      ) : (
        <ul className="receipts__list">
          {items.map((r) => (
            <li key={r.userId} className="receipts__item">
              <div className="receipts__who">
                <strong>{iso(r.name)}</strong>
                <span className="receipts__id">{r.publicId}</span>
              </div>
              <div className="receipts__when">
                <span>{t('receipts.first', { at: formatDateTime(r.firstOpenedAt, lang) })}</span>
                <span>{t('receipts.last', { at: formatDateTime(r.lastOpenedAt, lang) })}</span>
                <span className="receipts__count">{t('receipts.opens', { count: r.openCount })}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
