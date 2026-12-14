import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { Download, FileText, Hourglass, Send, Undo2 } from 'lucide-react';
import { BarChart, Button, Card, ColumnChart, EmptyState, PieChart, SkeletonRows, Tabs } from '../../design-system/components';
import { FactoryScope } from '../../layout/FactoryScope';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { appLocale, DEFAULT_CURRENCY, formatAmount } from '../../shared/format';
import './DashboardsPage.css';

export function DashboardsPage() {
  const { t, i18n } = useTranslation();
  const { can, activeSite } = useAuth();
  const [measure, setMeasure] = useState('count');
  const allowed = can('dashboards');
  const query = useQuery({
    queryKey: ['dashboard', activeSite],
    queryFn: () => queries.dashboard(new URLSearchParams({ months: '6' }), activeSite),
    enabled: allowed,
  });

  if (!allowed) return <Navigate to="/" replace />;
  if (query.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (query.isError || !query.data) return <EmptyState tone="error" title={t('common.error')} />;
  const d = query.data;
  const lang = appLocale(i18n.language);
  const figure = (v: number) => new Intl.NumberFormat(lang).format(v);
  const monthName = (ym: string) => new Intl.DateTimeFormat(lang, { month: 'short' }).format(new Date(`${ym}-01T00:00:00`));

  const deptSlices = d.byDepartment.map((r) => ({
    label: lang === 'ar' ? r.nameAr || r.nameEn : r.nameEn,
    value: measure === 'count' ? r.count : Number(r.amount),
  }));
  const stageRows = d.pendingByStage.map((r) => ({ label: `${t('dashboard.stage')} ${r.stepNo} · ${t(`roles.${r.roleCode}`)}`, value: r.count }));
  const months = [...new Set(d.byTypeMonth.map((r) => r.month))].sort();
  const types = [...new Set(d.byTypeMonth.map((r) => r.typeCode))];
  const monthRows = months.map((m) => ({
    label: monthName(m),
    value: d.byTypeMonth.filter((r) => r.month === m).reduce((a, r) => a + r.count, 0),
  }));
  const rate = d.returnedRate.submitted === 0 ? 0 : Math.round((d.returnedRate.returned / d.returnedRate.submitted) * 100);
  const fmtHours = (hours: number) => (hours < 1 ? t('dashboard.lessThanHour') : t('dashboard.hoursValue', { hours }));
  const totalDocs = d.byDepartment.reduce((a, r) => a + r.count, 0);
  const pendingDocs = d.pendingByStage.reduce((a, r) => a + r.count, 0);

  const exportCsv = async () => {
    try { await api('/dashboards/summary?months=1&download=1'); } catch { return; }
    const rows: string[][] = [['section', 'label', 'count', 'amount']];
    for (const r of d.byDepartment) rows.push(['by_department', r.nameEn, String(r.count), String(r.amount)]);
    for (const r of d.pendingByStage) rows.push(['pending_by_stage', `step ${r.stepNo} ${r.roleCode}`, String(r.count), '']);
    for (const r of d.byTypeMonth) rows.push(['by_type_month', `${r.typeCode} ${r.month}`, String(r.count), '']);
    rows.push(['returned_rate', `${d.returnedRate.returned}/${d.returnedRate.submitted}`, String(rate), '']);
    for (const r of d.avgApprovalByStage) rows.push(['avg_approval_hours_by_stage', `step ${r.stepNo} ${r.roleCode}`, String(r.avgHours), String(r.count)]);
    const csv = rows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `flow-dashboard-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kpis = [
    { icon: <FileText size={15} />, label: t('dashboard.kpi.total'), value: figure(totalDocs), note: t('dashboard.kpi.totalNote') },
    { icon: <Hourglass size={15} />, label: t('dashboard.kpi.pending'), value: figure(pendingDocs), note: t('dashboard.kpi.pendingNote') },
    { icon: <Send size={15} />, label: t('dashboard.kpi.submitted'), value: figure(d.returnedRate.submitted), note: t('dashboard.kpi.submittedNote') },
    { icon: <Undo2 size={15} />, label: t('dashboard.kpi.returned'), value: `${figure(rate)}%`, note: t('dashboard.kpi.returnedNote') },
    { icon: <Hourglass size={15} />, label: t('dashboard.kpi.avgDecision'), value: d.avgDecisionHours === null ? '—' : fmtHours(d.avgDecisionHours), note: t('dashboard.kpi.avgDecisionNote') },
  ];

  return (
    <>
      <FactoryScope />
      <PageHeader
        title={t('nav.dashboards')}
        subtitle={t('dashboard.subtitle')}
        actions={
          can('reports.download.summary') ? (
            <Button variant="secondary" onClick={exportCsv}>
              <Download size={15} />
              {t('dashboard.export')}
            </Button>
          ) : undefined
        }
      />
      <div className="dash-kpis">
        {kpis.map((k) => (
          <div key={k.label} className="dash-kpi">
            <div className="dash-kpi__top">
              <span className="dash-kpi__icon" aria-hidden="true">{k.icon}</span>
              <span className="dash-kpi__label">{k.label}</span>
            </div>
            <span className="dash-kpi__value">{k.value}</span>
            <span className="dash-kpi__note">{k.note}</span>
          </div>
        ))}
      </div>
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
            <PieChart
              slices={deptSlices}
              formatValue={measure === 'count' ? figure : (v) => formatAmount(String(v), DEFAULT_CURRENCY, lang)}
              centerLabel={measure === 'count' ? undefined : formatAmount(String(deptSlices.reduce((a, s) => a + s.value, 0)), DEFAULT_CURRENCY, lang)}
            />
          ) : (
            <EmptyState title={t('dashboard.empty')} />
          )}
        </Card>
        <Card>
          <h3 className="card__title">{t('dashboard.pendingByStage')}</h3>
          {stageRows.length ? <BarChart rows={stageRows} /> : <EmptyState title={t('dashboard.empty')} />}
        </Card>
        <Card>
          <h3 className="card__title">{t('dashboard.avgByStage')}</h3>
          {d.avgApprovalByStage.length ? (
            <BarChart rows={d.avgApprovalByStage.map((r) => ({ label: `${t('dashboard.stage')} ${r.stepNo} · ${t(`roles.${r.roleCode}`)} · ${fmtHours(r.avgHours)}`, value: r.avgHours }))} />
          ) : (
            <EmptyState title={t('dashboard.empty')} />
          )}
        </Card>
        <Card>
          <h3 className="card__title">{t('dashboard.byMonth')}</h3>
          {monthRows.length ? <ColumnChart rows={monthRows} formatValue={figure} /> : <EmptyState title={t('dashboard.empty')} />}
        </Card>
        <Card>
          <h3 className="card__title">{t('dashboard.returnedRate')}</h3>
          <p className="dashboards-rate figure">{figure(rate)}%</p>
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
