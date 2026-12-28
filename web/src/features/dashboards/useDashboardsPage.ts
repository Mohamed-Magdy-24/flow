import { useQuery } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { appLocale } from '../../shared/format';

export function useDashboardsPage() {
  const { t, i18n } = useTranslation();
  const { can, activeSite } = useAuth();
  const { state, setter } = useViewModelState({ measure: 'count' });
  const { measure } = state; const setMeasure = setter('measure');
  const allowed = can('dashboards');
  const query = useQuery({
    queryKey: ['dashboard', activeSite],
    queryFn: () => queries.dashboard(new URLSearchParams({ months: '6' }), activeSite),
    enabled: allowed,
  });
  const lang = appLocale(i18n.language);
  const figure = (value: number) => new Intl.NumberFormat(lang).format(value);
  const monthName = (month: string) => new Intl.DateTimeFormat(lang, { month: 'short' }).format(new Date(`${month}-01T00:00:00`));
  const data = query.data;
  const deptSlices = data?.byDepartment.map((row) => ({
    label: lang === 'ar' ? row.nameAr || row.nameEn : row.nameEn,
    value: measure === 'count' ? row.count : Number(row.amount),
  })) ?? [];
  const stageRows = data?.pendingByStage.map((row) => ({
    label: `${t('dashboard.stage')} ${row.stepNo} · ${t(`roles.${row.roleCode}`)}`, value: row.count,
  })) ?? [];
  const months = data ? [...new Set(data.byTypeMonth.map((row) => row.month))].sort() : [];
  const types = data ? [...new Set(data.byTypeMonth.map((row) => row.typeCode))] : [];
  const monthRows = months.map((month) => ({
    label: monthName(month),
    value: data!.byTypeMonth.filter((row) => row.month === month).reduce((sum, row) => sum + row.count, 0),
  }));
  const rate = data && data.returnedRate.submitted !== 0
    ? Math.round((data.returnedRate.returned / data.returnedRate.submitted) * 100) : 0;
  const fmtHours = (hours: number) => hours < 1 ? t('dashboard.lessThanHour') : t('dashboard.hoursValue', { hours });
  const exportCsv = async () => {
    if (!data) return;
    try { await queries.dashboardDownloadProbe(); } catch { return; }
    const rows: string[][] = [['section', 'label', 'count', 'amount']];
    data.byDepartment.forEach((row) => rows.push(['by_department', row.nameEn, String(row.count), String(row.amount)]));
    data.pendingByStage.forEach((row) => rows.push(['pending_by_stage', `step ${row.stepNo} ${row.roleCode}`, String(row.count), '']));
    data.byTypeMonth.forEach((row) => rows.push(['by_type_month', `${row.typeCode} ${row.month}`, String(row.count), '']));
    rows.push(['returned_rate', `${data.returnedRate.returned}/${data.returnedRate.submitted}`, String(rate), '']);
    data.avgApprovalByStage.forEach((row) => rows.push(['avg_approval_hours_by_stage', `step ${row.stepNo} ${row.roleCode}`, String(row.avgHours), String(row.count)]));
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `flow-dashboard-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  return { t, allowed, query, data, measure, setMeasure, lang, figure, deptSlices, stageRows,
    monthRows, rate, fmtHours, types, exportCsv };
}
