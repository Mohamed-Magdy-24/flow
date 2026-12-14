import { useTranslation } from 'react-i18next';
import { Card, Table, type Column } from '../../design-system/components';
import type { DocumentDetail, DocumentReference, DocumentSystemEvent } from '../../shared/api/types';
import { DateText } from '../../shared/DateText';
import { appLocale, formatDateTime } from '../../shared/format';

/**
 * The codes a system outside Flow wrote onto this paper, and the reference fields still waiting for one.
 *
 * A paper with no code says which of two things is true: it has been sent and the answer has not come
 * back, or nothing has been sent for it. An empty line would read as a third thing - that this paper
 * carries no code at all - which is a different statement.
 */
function label(r: DocumentReference, lang: string): string {
  if (lang === 'ar') return r.labelAr ?? r.labelEn ?? r.fieldKey;
  return r.labelEn ?? r.labelAr ?? r.fieldKey;
}

function connectionName(c: { code: string | null; nameEn: string | null; nameAr: string | null } | null | undefined, lang: string): string {
  if (!c) return '';
  return (lang === 'ar' ? c.nameAr ?? c.nameEn : c.nameEn ?? c.nameAr) ?? c.code ?? '';
}

export function ReferencesCard({ doc, lang }: { doc: DocumentDetail; lang: string }) {
  const { t, i18n } = useTranslation();
  const when = (iso: string): string => formatDateTime(iso, appLocale(i18n.language));
  return (
    <Card title={t('reference.title')}>
      <dl className="reference__list">
        {doc.references.map((r) => (
          <div key={r.fieldKey} className="reference__pair">
            <dt className="reference__label">{label(r, lang)}</dt>
            <dd className="reference__value">
              {r.value ? (
                <>
                  <bdi className="reference__code">{r.value}</bdi>
                  {r.writtenAt && (
                    <span className="reference__when">
                      {t('reference.written', { connection: connectionName(r.connection, lang), when: when(r.writtenAt) })}
                    </span>
                  )}
                </>
              ) : r.push ? (
                <span className="reference__waiting">
                  {r.push.state === 'dead' || r.push.state === 'failed'
                    ? t('reference.pushFailed', {
                        connection: connectionName(r.push.connection ?? r.connection, lang),
                        error: r.push.error ?? t('reference.pushFailedUnknown'),
                        when: when(r.push.at),
                      })
                    : t('reference.waiting', { connection: connectionName(r.push.connection ?? r.connection, lang), when: when(r.push.at) })}
                </span>
              ) : (
                <span className="reference__none">{t('reference.notYet')}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** What a system did to the paper, shown on the timeline but never among the decisions. */
export function SystemUpdates({ doc, lang }: { doc: DocumentDetail; lang: string }) {
  const { t } = useTranslation();
  const columns: Column<DocumentSystemEvent>[] = [
    { key: 'kind', header: t('reference.kind'), render: (e) => t(`reference.kinds.${e.kind}`, { defaultValue: e.kind }) },
    { key: 'value', header: t('reference.value'), render: (e) => <span dir="ltr">{e.value ?? '—'}</span> },
    {
      key: 'by',
      header: t('reference.by'),
      render: (e) => (lang === 'ar' ? e.connectionNameAr ?? e.connectionCode : e.connectionNameEn ?? e.connectionCode) ?? '—',
    },
    { key: 'when', header: t('detail.columns.when'), render: (e) => <DateText value={e.at} withTime /> },
  ];
  return (
    <Card title={t('reference.systemUpdates')}>
      <p className="field__hint">{t('reference.systemNotDecision')}</p>
      <Table columns={columns} rows={doc.systemEvents} rowKey={(e) => `${e.kind}-${e.at}-${e.value ?? ''}`} />
    </Card>
  );
}
