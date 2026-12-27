

import { useWaited } from '../../tracking/TrackingPage';
import { useQuery } from '@tanstack/react-query';

import { useTranslation } from 'react-i18next';

import { Card } from '../../../design-system/components';

import { queries } from '../../../shared/api/queries';

import { DateText } from '../../../shared/DateText';

export function TrailCard({ documentId }: { documentId: string }) {
  const { t } = useTranslation();
  const waited = useWaited();
  const query = useQuery({ queryKey: ['tracking-trail', documentId], queryFn: () => queries.trackingTrail(documentId) });
  const events = query.data?.events ?? [];
  if (events.length === 0) return null;
  return (
    <Card>
      <h3 className="card__title">{t('tracking.trailTitle')}</h3>
      <ol style={{ margin: 0, paddingInline: 'var(--space-4)', display: 'grid', gap: 'var(--space-2)' }}>
        {events.map((e, i) => (
          <li key={i}>
            <strong>{t(`tracking.kind.${e.kind}`)}</strong>
            {e.step !== null ? <span> · {t('tracking.stepN', { step: e.step })}</span> : null}
            {e.actor ? <span> · {e.actor}</span> : null}
            {e.side ? <span> · <em>{t(`canvas.branch.${e.side}`)}</em></span> : null}
            <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}> · <DateText value={e.at} withTime />{i > 0 && e.gapHours > 0 ? ` · ${t('tracking.afterGap', { waited: waited(e.gapHours) })}` : ''}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
