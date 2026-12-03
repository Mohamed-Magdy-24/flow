import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { BarChart, Card, EmptyState, PieChart, SkeletonRows, Tabs } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { formatAmount } from '../../shared/format';
import './DashboardsPage.css';

const DASHBOARD_ROLES = ['finance_manager', 'cfo', 'gm', 'factory_manager', 'dept_manager'];

export function DashboardsPage() {
  const { t, i18n } = useTranslation();
  const { profile, activeSite } = useAuth();
  const [measure, setMeasure] = useState('count');
  const allowed = (profile?.roles ?? []).some((r) => DASHBOARD_ROLES.includes(r));
  const query = useQuery({
    queryKey: ['dashboard', activeSite],
    queryFn: () => queries.dashboard(new URLSearchParams({ months: '6' }), activeSite),
    enabled: allowed,
  });

  if (!allowed) return <Navigate to="/" replace />;
  if (query.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (query.isError || !query.data) return <EmptyState tone="error" title={t('common.error')} />;
  const d = query.data;
  const lang = i18n.language;

  const deptSlices = d.byDepartment.map((r) => ({
    label: lang === 'ar' ? r.nameAr || r.nameEn : r.nameEn,
    value: measure === 'count' ? r.count : Number(r.amount),
  }));
  const stageRows = d.pendingByStage.map((r) => ({ label: `${t('dashboard.stage')} ${r.stepNo} · ${t(`roles.${r.roleCode}`)}`, value: r.count }));
  const months = [...new Set(d.byTypeMonth.map((r) => r.month))].sort();
  const types = [...new Set(d.byTypeMonth.map((r) => r.typeCode))];
  const monthRows = months.map((m) => ({
    label: m,
    value: d.byTypeMonth.filter((r) => r.month === m).reduce((a, r) => a + r.count, 0),
  }));
  const rate = d.returnedRate.submitted === 0 ? 0 : Math.round((d.returnedRate.returned / d.returnedRate.submitted) * 100);

  return (
    <>
      <PageHeader title={t('nav.dashboards')} subtitle={t('dashboard.subtitle')} />
      <div className="dashboards-grid">
        <Card>
          <div className="dashboards-card-head">
            <h3 className="card__title">{t('dashboard.byDepartment')}</h3>
            <Tabs
              active={measure}
              onChange={setMeasure}
              items={[
                { id: 'count', label: t('dashboard.measure.count') },
                { id: 'amount', label: t('dashboard.measure.amount') },
              ]}
            />
          </div>
          {deptSlices.length ? (
            <PieChart slices={deptSlices} centerLabel={measure === 'count' ? undefined : formatAmount(String(deptSlices.reduce((a, s) => a + s.value, 0)), 'EGP', lang)} />
          ) : (
            <EmptyState title={t('dashboard.empty')} />
          )}
        </Card>
        <Card>
          <h3 className="card__title">{t('dashboard.pendingByStage')}</h3>
          {stageRows.length ? <BarChart rows={stageRows} /> : <EmptyState title={t('dashboard.empty')} />}
        </Card>
        <Card>
          <h3 className="card__title">{t('dashboard.byMonth')}</h3>
          {monthRows.length ? <BarChart rows={monthRows} /> : <EmptyState title={t('dashboard.empty')} />}
        </Card>
        <Card>
          <h3 className="card__title">{t('dashboard.returnedRate')}</h3>
          <p className="dashboards-rate">{rate}%</p>
          <p className="dashboards-rate-note">{t('dashboard.returnedNote', { returned: d.returnedRate.returned, submitted: d.returnedRate.submitted })}</p>
        </Card>
        <Card>
          <h3 className="card__title">{t('dashboard.byType')}</h3>
          {types.length ? (
            <BarChart
              rows={types.map((code) => ({
                label: t(`docTypes.${code}`, { defaultValue: code }),
                value: d.byTypeMonth.filter((r) => r.typeCode === code).reduce((a, r) => a + r.count, 0),
              }))}
            />
          ) : (
            <EmptyState title={t('dashboard.empty')} />
          )}
        </Card>
      </div>
    </>
  );
}
