import { useQuery } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState, QueryError, SkeletonRows, Table } from '../../design-system/components';
import { Download } from 'lucide-react';
import { FactoryScope } from '../../layout/FactoryScope';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { appLocale } from '../../shared/format';
import './MonitoringPage.css';
import { MonitoringDefinitions, MonitoringMonthRange, MonitoringYearPicker, monitoringColumns } from './MonitoringViews';
import { MonitoringModules, type ModuleId } from './MonitoringModules';
import { MonitoringMatrix } from './MonitoringMatrix';
import { monitoringExportRows } from './monitoringExport';

/**
 * What each person did with the papers they raised, read from the documents themselves. Every
 * figure is a count or a sum of real papers; nothing here is estimated, and amounts are never added
 * across currencies because such a total could not be spent.
 */
export function MonitoringPage() {
  const { t, i18n } = useTranslation();
  const { can, activeSite } = useAuth();
  const lang = appLocale(i18n.language);
  // His words: "filters beyond year only". The year is the window; the two months narrow it.
  const { state, setter } = useViewModelState(() => ({
    year: new Date().getFullYear(), open: null as ModuleId | null, fromMonth: '', toMonth: '',
  }));
  const { year, open, fromMonth, toMonth } = state;
  const setYear = setter('year'); const setOpen = setter('open');
  const setFromMonth = setter('fromMonth'); const setToMonth = setter('toMonth');
  // The finance team's view, or the narrow one every signed-in person holds for his own department.
  const narrow = !can('monitoring');
  const allowed = !narrow || can('monitoringDepartment');

  const people = useQuery({
    queryKey: ['monitoring', year, activeSite, fromMonth, toMonth],
    queryFn: () => queries.monitoringPeople(year, activeSite, fromMonth, toMonth),
    enabled: allowed,
  });

  if (!allowed) return <EmptyState title={t('common.noAccessPage')} />;
  if (people.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (people.isError) return <QueryError onRetry={() => void people.refetch()} />;

  // People with nothing to show this year are left out: an empty row tells the reader nothing and
  // pushes the people who did raise papers off the screen.
  const rows = (people.data?.items ?? []).filter((row) => row.counts.raised > 0 || row.waitingOnThem > 0);
  const columns = monitoringColumns(t, lang, narrow);
  const exportRows = monitoringExportRows(rows, year, narrow, t, lang);

  return (
    <>
      <FactoryScope />
      <PageHeader title={t('monitoring.title')} subtitle={t('monitoring.subtitle')}
        actions={<Button variant="secondary" onClick={exportRows}><Download size={15} />{t('monitoring.exportRows')}</Button>} />
      <MonitoringYearPicker year={year} onYear={setYear} t={t} />
      <MonitoringMonthRange from={fromMonth} to={toMonth} onFrom={setFromMonth} onTo={setToMonth} />
      {narrow && <p className="monitoring__note">{t('monitoring.departmentScope')}</p>}
      <MonitoringModules rows={rows} open={open} onOpen={setOpen} year={year} activeSite={activeSite}
        fromMonth={fromMonth} toMonth={toMonth} narrow={narrow} />
      {!narrow && <MonitoringDefinitions t={t} />}
      {rows.length === 0 ? (
        <EmptyState title={t('monitoring.empty')} body={t('monitoring.emptyHint')} />
      ) : (
        <>
          <Table columns={columns} rows={rows} rowKey={(row) => row.userId} />
          {!narrow && <MonitoringMatrix rows={rows} />}
          <p className="monitoring__note">{t('monitoring.onlyActive')}</p>
        </>
      )}
    </>
  );
}
