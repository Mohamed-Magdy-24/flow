import type { PayloadDto } from '../../../shared/payload';
import { useTranslation, Trans } from 'react-i18next';
import { Card, EmptyState } from '../../../design-system/components';
import { DateText } from '../../../shared/DateText';

export function RulesHistoryCard({ history, wordsOf }: PayloadDto) {
  const { t } = useTranslation();
  const entries = history.data?.entries ?? [];
  return (
    <Card title={t('rules.history.title')}>
      <p className="rules__hint">{t('rules.history.intro')}</p>
      {entries.length === 0 ? <EmptyState title={t('rules.history.empty')} /> : (
        <ul className="rules__history">{entries.map((e: PayloadDto, index: number) => (
          <li key={`${e.at}-${index}`}><span className="rules__history__what">
            {e.action === 'delete' ? t('rules.history.removedWords', { sentence: wordsOf(e.before) })
              : e.action === 'update' ? t('rules.history.changedWords', { before: wordsOf(e.before), after: wordsOf(e.after) })
                : t('rules.history.createdWords', { sentence: wordsOf(e.after) })}
          </span><span className="rules__history__who"><Trans i18nKey="rules.history.by" values={{ name: e.actorName ?? '' }} components={{ date: <DateText value={e.at} withTime /> }} /></span></li>
        ))}</ul>
      )}
    </Card>
  );
}
