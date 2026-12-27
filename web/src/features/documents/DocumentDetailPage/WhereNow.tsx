import { iso } from '../../../shared/bidi';

import { useWaited } from '../../tracking/TrackingPage';

import { useTranslation } from 'react-i18next';

import { Card } from '../../../design-system/components';

import type { DocumentDetail } from '../../../shared/api/types';

export function WhereNow({ where }: { where: NonNullable<DocumentDetail['where']> }) {
  const { t } = useTranslation();
  const waited = useWaited();
  const names = where.holders.map((h) => (h.onBehalfOfName ? `${iso(h.name)} (${t('detail.onBehalfOf', { name: iso(h.onBehalfOfName) })})` : iso(h.name))).join(t('detail.nameSep'));
  return (
    <Card>
      <h3 className="card__title">{t('tracking.whereNow')}</h3>
      <div style={{ display: 'grid', gap: 'var(--space-1)' }}>
        <strong>{t('tracking.atStage', { step: where.step, role: t(`roles.${where.roleCode}`) })}</strong>
        <span>{where.holders.length > 0 ? t('tracking.heldBy', { names }) : t('tracking.nobody')}</span>
        <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{where.hours < 1 ? t('tracking.justNow') : t('tracking.sinceFor', { waited: waited(where.hours) })}</span>
      </div>
    </Card>
  );
}
