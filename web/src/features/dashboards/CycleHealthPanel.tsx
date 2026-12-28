import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState } from '../../design-system/components';
import { useAuth } from '../../shared/auth/AuthContext';
import { queries } from '../../shared/api/queries';
import type { CycleHealthRow } from '../../shared/api/types';
import './CycleHealthPanel.css';

/**
 * Per-cycle health (#46): score, return rate, average stage time and the
 * blocking stage per cycle, from the same scoped aggregates as the summary.
 * A cycle with no decided stage shows no score rather than an invented one.
 */
export function CycleHealthPanel() {
  const { t } = useTranslation();
  const { activeSite, can } = useAuth();
  const health = useQuery({
    queryKey: ['cycle-health', activeSite],
    queryFn: () => queries.cycleHealth(activeSite),
    enabled: can('dashboards'),
  });
  if (!can('dashboards')) return null;
  const items = health.data?.items ?? [];
  return (
    <Card>
      <div className="dashboards-card-head">
        <h3 className="card__title">{t('dashboard.cycleHealth')}</h3>
        <span className="cycle-health__hint">{t('dashboard.cycleHealthHint')}</span>
      </div>
      {health.isLoading ? (
        <p className="cycle-health__hint">{t('common.loading')}</p>
      ) : items.length === 0 ? (
        <EmptyState title={t('dashboard.empty')} />
      ) : (
        <div className="cycle-health__list">
          {items.map((row) => <CycleHealthCard key={row.workflowId} row={row} />)}
        </div>
      )}
    </Card>
  );
}

function CycleHealthCard({ row }: { row: CycleHealthRow }) {
  const { t, i18n } = useTranslation();
  const hours = (value: number | null) =>
    value === null ? '—' : value < 1 ? t('dashboard.lessThanHour') : t('dashboard.hoursValue', { hours: value });
  return (
    <article className="cycle-health__row">
      <header className="cycle-health__head">
        <span className="cycle-health__name">
          {(i18n.language === 'ar' ? row.typeNameAr : row.typeNameEn) ?? row.name}
          <span className="cycle-health__code">{row.typeCode ?? row.code}</span>
        </span>
        <span className="cycle-health__score" aria-label={t('dashboard.healthScore')}>
          {row.score === null ? t('dashboard.healthNoScore') : `${row.score} / 100`}
        </span>
      </header>
      <dl className="cycle-health__facts">
        <div>
          <dt>{t('dashboard.healthReturnRate')}</dt>
          <dd>
            {row.returnRate.rate === null ? '—' : `${row.returnRate.rate}%`}
            <span className="cycle-health__basis">
              {t('dashboard.returnedNote', { returned: row.returnRate.returned, submitted: row.returnRate.submitted })}
            </span>
          </dd>
        </div>
        <div>
          <dt>{t('dashboard.healthAvgStage')}</dt>
          <dd>
            {hours(row.avgStageHours)}
            <span className="cycle-health__basis">{t('dashboard.healthDecided', { count: row.decided })}</span>
          </dd>
        </div>
        <div>
          <dt>{t('dashboard.healthBlocking')}</dt>
          <dd>
            {row.blockingStage
              ? `${t('dashboard.stage')} ${row.blockingStage.stepNo} · ${
                  row.blockingStage.assigneeName ??
                  (row.blockingStage.roleCode ? t(`roles.${row.blockingStage.roleCode}`, { defaultValue: row.blockingStage.roleCode }) : '')
                }`
              : t('dashboard.healthBlockingNone')}
            {row.blockingStage && (
              <span className="cycle-health__basis">
                {t('dashboard.healthPending', { count: row.blockingStage.pending })}
                {row.blockingStage.oldestPendingHours !== null &&
                  ` · ${t('dashboard.healthOldest', { hours: row.blockingStage.oldestPendingHours })}`}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>{t('dashboard.kpi.pending')}</dt>
          <dd>
            {row.pending}
            <span className="cycle-health__basis">{t('dashboard.healthSubmitted', { count: row.submitted })}</span>
          </dd>
        </div>
      </dl>
      {row.stages.length > 0 && (
        <ul className="cycle-health__stages">
          {row.stages.map((stage) => (
            <li key={stage.stepNo}>
              <span>
                {t('dashboard.stage')} {stage.stepNo}
                {' · '}
                {stage.assigneeName ?? (stage.roleCode ? t(`roles.${stage.roleCode}`, { defaultValue: stage.roleCode }) : '')}
              </span>
              <span>
                {hours(stage.avgHours)} · {t('dashboard.healthPending', { count: stage.pending })}
                {stage.returnRate !== null && ` · ${stage.returnRate}%`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
