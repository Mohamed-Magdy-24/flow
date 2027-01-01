import { Download, FileText, Hourglass, Send, Undo2 } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { Button, EmptyState, SkeletonRows } from '../../design-system/components';
import { FactoryScope } from '../../layout/FactoryScope';
import { PageHeader } from '../../layout/PageHeader';
import { DEFAULT_CURRENCY, formatAmount } from '../../shared/format';
import { DocumentStatus } from '../../shared/api/types';
import { DashboardCharts, DashboardKpis, type DashboardKpi } from './DashboardParts';
import { useDashboardsPage } from './useDashboardsPage';
import { CycleHealthPanel } from './CycleHealthPanel';
import './DashboardsPage.css';

export function DashboardsPage() {
  const state = useDashboardsPage();
  const { t } = state;
  if (!state.allowed) return <Navigate to="/" replace />;
  if (state.query.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (state.query.isError || !state.data) return <EmptyState tone="error" title={t('common.error')} />;
  const data = state.data;
  const totalDocs = data.byDepartment.reduce((sum, row) => sum + row.count, 0);
  const pendingDocs = data.pendingByStage.reduce((sum, row) => sum + row.count, 0);
  const kpis: DashboardKpi[] = [
    { icon: <FileText size={15} />, label: t('dashboard.kpi.total'), value: state.figure(totalDocs), note: t('dashboard.kpi.totalNote'), to: '/documents/all' },
    { icon: <Hourglass size={15} />, label: t('dashboard.kpi.pending'), value: state.figure(pendingDocs), note: t('dashboard.kpi.pendingNote'), to: `/documents/all?status=${DocumentStatus.InReview}` },
    { icon: <Send size={15} />, label: t('dashboard.kpi.accepted'), value: state.figure(data.accepted), note: t('dashboard.kpi.acceptedNote'), to: `/documents/all?status=${DocumentStatus.Approved}` },
    { icon: <Undo2 size={15} />, label: t('dashboard.kpi.returned'), value: `${state.figure(state.rate)}%`, note: t('dashboard.kpi.returnedNote'), to: `/documents/all?status=${DocumentStatus.Returned}` },
    { icon: <Hourglass size={15} />, label: t('dashboard.kpi.avgDecision'), value: data.avgDecisionHours === null ? '—' : state.fmtHours(data.avgDecisionHours), note: t('dashboard.kpi.avgDecisionNote'), to: '/dashboards/decision-time' },
  ];
  const avgRows = data.avgApprovalByStage.map((row) => ({
    label: `${t('dashboard.stage')} ${row.stepNo} · ${t(`roles.${row.roleCode}`)} · ${state.fmtHours(row.avgHours)}`,
    value: row.avgHours,
  }));
  const typeRows = state.types.map((code) => ({
    label: t(`docTypes.${code}`, { defaultValue: code }),
    value: data.byTypeMonth.filter((row) => row.typeCode === code).reduce((sum, row) => sum + row.count, 0),
  }));
  return (
    <>
      <FactoryScope />
      <PageHeader title={t('nav.dashboards')} subtitle={t('dashboard.subtitle')}
        actions={state.allowed ? (
          <Button variant="secondary" onClick={() => void state.exportCsv()}><Download size={15} />{t('dashboard.export')}</Button>
        ) : undefined} />
      <DashboardKpis items={kpis} />
      <DashboardCharts
        measure={state.measure} setMeasure={state.setMeasure} deptSlices={state.deptSlices}
        stageRows={state.stageRows} avgRows={avgRows} monthRows={state.monthRows}
        rate={state.rate} returnedSubmitted={data.returnedRate.submitted}
        returned={data.returnedRate.returned} typeRows={typeRows}
        formatCount={state.figure}
        formatAmount={(value) => formatAmount(String(value), DEFAULT_CURRENCY, state.lang)}
        centerAmount={formatAmount(String(state.deptSlices.reduce((sum, slice) => sum + slice.value, 0)), DEFAULT_CURRENCY, state.lang)}
      />
      <CycleHealthPanel />
    </>
  );
}
