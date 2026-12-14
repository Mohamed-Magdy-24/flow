import { Trans, useTranslation } from 'react-i18next';
import { Card, Table, type Column } from '../../design-system/components';
import type { DocumentDetail, DocumentReference, DocumentSystemEvent } from '../../shared/api/types';
import { DateText } from '../../shared/DateText';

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

function connectionName(c: { code: string | null; nameEn: string | null; nameAr: string | null } | null, lang: string): string {
  if (!c) return '';
  return (lang === 'ar' ? c.nameAr ?? c.nameEn : c.nameEn ?? c.nameAr) ?? c.code ?? '';
}

export function ReferencesCard({ doc, lang }: { doc: DocumentDetail; lang: string }) {
  const { t } = useTranslation();
  return (
    <Card title={t('reference.title')}>
      <dl className="reference__list">
        {doc.references.map((r) => (
          <div key={r.fieldKey} className="reference__pair">
            <dt className="reference__label">{label(r, lang)}</dt>
            <dd className="reference__value" dir="ltr">
              {r.value ? (
                <>
                  <bdi className="reference__code">{r.value}</bdi>
                  {r.writtenAt && (
                    <span className="reference__when">
                      <Trans
                        i18nKey="reference.written"
                        values={{ connection: connectionName(r.connection, lang) }}
                        components={{ when: <DateText value={r.writtenAt} withTime /> }}
                      />
                    </span>
                  )}
                </>
              ) : r.push ? (
                <span className="reference__waiting" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                  {r.push.state === 'dead' || r.push.state === 'failed' ? (
                    <Trans
                      i18nKey="reference.pushFailed"
                      values={{ connection: connectionName(r.connection, lang), error: r.push.error ?? t('reference.pushFailedUnknown') }}
                      components={{ when: <DateText value={r.push.at} withTime /> }}
                    />
                  ) : (
                    <Trans
                      i18nKey="reference.waiting"
                      values={{ connection: connectionName(r.connection, lang) }}
                      components={{ when: <DateText value={r.push.at} withTime /> }}
                    />
                  )}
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
