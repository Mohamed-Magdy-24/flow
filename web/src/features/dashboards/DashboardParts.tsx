import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { BarChart, Card, ColumnChart, EmptyState, PieChart, Tabs } from '../../design-system/components';

/** One counter on the panel. When it names a page, the whole plate is the way there. */
export interface DashboardKpi {
  icon: React.ReactNode;
  label: string;
  value: string;
  note: string;
  to?: string;
}

export function DashboardKpis({ items }: { items: DashboardKpi[] }) {
  return (
    <div className="dash-kpis">
      {items.map((item) => <DashboardKpiPlate key={item.label} item={item} />)}
    </div>
  );
}

function DashboardKpiPlate({ item }: { item: DashboardKpi }) {
  const body = (
    <>
      <div className="dash-kpi__top">
        <span className="dash-kpi__icon" aria-hidden="true">{item.icon}</span>
        <span className="dash-kpi__label">{item.label}</span>
      </div>
      <span className="dash-kpi__value">{item.value}</span>
      <span className="dash-kpi__note">{item.note}</span>
    </>
  );
  if (!item.to) return <div className="dash-kpi">{body}</div>;
  return <Link to={item.to} className="dash-kpi dash-kpi--link">{body}</Link>;
}

export function DashboardCharts({
  measure, setMeasure, deptSlices, stageRows, avgRows, monthRows, rate,
  returnedSubmitted, returned, typeRows, formatCount, formatAmount, centerAmount,
}: {
  measure: string; setMeasure: (value: string) => void;
  deptSlices: { label: string; value: number }[];
  stageRows: { label: string; value: number }[];
  avgRows: { label: string; value: number }[];
  monthRows: { label: string; value: number }[];
  rate: number;
  returnedSubmitted: number;
  returned: number;
  typeRows: { label: string; value: number }[];
  formatCount: (value: number) => string;
  formatAmount: (value: number) => string;
  centerAmount: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="dashboards-grid">
      <Card>
        <div className="dashboards-card-head">
          <h3 className="card__title">{t('dashboard.byDepartment')}</h3>
          <Tabs active={measure} onChange={setMeasure} items={[
            { id: 'count', label: t('dashboard.measure.count') },
            { id: 'amount', label: t('dashboard.measure.amount') },
          ]} />
        </div>
        {deptSlices.length ? (
          <PieChart slices={deptSlices} formatValue={measure === 'count' ? formatCount : formatAmount}
            centerLabel={measure === 'count' ? undefined : centerAmount} />
        ) : <EmptyState title={t('dashboard.empty')} />}
      </Card>
      <Card><h3 className="card__title">{t('dashboard.pendingByStage')}</h3>
        {stageRows.length ? <BarChart rows={stageRows} /> : <EmptyState title={t('dashboard.empty')} />}</Card>
      <Card><h3 className="card__title">{t('dashboard.avgByStage')}</h3>
        {avgRows.length ? <BarChart rows={avgRows} /> : <EmptyState title={t('dashboard.empty')} />}</Card>
      <Card><h3 className="card__title">{t('dashboard.byMonth')}</h3>
        {monthRows.length ? <ColumnChart rows={monthRows} formatValue={formatCount} /> : <EmptyState title={t('dashboard.empty')} />}</Card>
      <Card>
        <h3 className="card__title">{t('dashboard.returnedRate')}</h3>
        <p className="dashboards-rate figure">{formatCount(rate)}%</p>
        <p className="dashboards-rate-note">{t('dashboard.returnedNote', { returned, submitted: returnedSubmitted })}</p>
      </Card>
      <Card><h3 className="card__title">{t('dashboard.byType')}</h3>
        {typeRows.length ? <BarChart rows={typeRows} /> : <EmptyState title={t('dashboard.empty')} />}</Card>
    </div>
  );
}
