import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Card, IconButton, SingleNameInput } from '../../../design-system/components';
import { move } from './Move';

/** The fixed system-wide statuses, in the order a paper passes through them. */
export function DocTypeStatusesCard({ state, set, setStatus }: PayloadDto) {
  const { t } = useTranslation();
  return (
      <Card>
        <h3 className="card__title">{t('docadmin.statuses')}</h3>
        <p className="field__hint docedit__note">{t('docadmin.statusesHint')}</p>
        <ol className="docedit__list">{state.statuses.map((s: PayloadDto, i: number) => (
          <li key={s.code} className="docedit__row docedit__row--status">
            <span className="docedit__num">{i + 1}</span><span className="docedit__status">{s.code}</span>
            <SingleNameInput label={t('common.name')} required value={{ nameEn: s.nameEn ?? '', nameAr: s.nameAr ?? '' }} onChange={(next) => setStatus(i, next)} maxLength={80} />
            <span className="docedit__tools">
              <IconButton label={t('docadmin.up')} variant="ghost" onClick={() => set({ statuses: move(state.statuses, i, -1) })}><ArrowUp size={15} /></IconButton>
              <IconButton label={t('docadmin.down')} variant="ghost" onClick={() => set({ statuses: move(state.statuses, i, 1) })}><ArrowDown size={15} /></IconButton>
            </span>
          </li>
        ))}</ol>
      </Card>
  );
}
