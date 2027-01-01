import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Card, EmptyState, SkeletonRows, Table, type Column } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import type { MeasurePaper, PersonMonitoring } from '../../shared/api/types';
import { formatAmount } from '../../shared/format';

/** The four measures plus the waiting queue, as the modules he asked for. */
const MEASURES = ['raised', 'withdrawn', 'paid', 'purchasing'] as const;
export type ModuleId = (typeof MEASURES)[number] | 'waiting';

/**
 * His words: "modules/icons for everything: uploaded papers, withdrawal, spending, purchase, awaiting
 * decision, average decision. Clicking any one shows under it a list expressing it, not just an
 * explanation." So each module is a door: it opens the papers behind it, and the average decision module
 * opens the page that measures it.
 */
export function MonitoringModules({ rows, open, onOpen, year, activeSite, fromMonth, toMonth, narrow = false }: {
  rows: PersonMonitoring[];
  open: ModuleId | null;
  onOpen: (id: ModuleId | null) => void;
  year: number;
  activeSite: string;
  fromMonth?: string;
  toMonth?: string;
  /** The narrow view is the question "who raised papers here", so it offers that module only. */
  narrow?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const total = (measure: ModuleId) => measure === 'waiting'
    ? rows.reduce((sum, row) => sum + row.waitingOnThem, 0)
    : rows.reduce((sum, row) => sum + row.counts[measure], 0);
  return (
    <>
      <div className="monitoring__modules">
        {(narrow ? ['raised' as const] : MEASURES).map((measure) => (
          <button key={measure} type="button" className="monitoring__module" aria-pressed={open === measure}
            onClick={() => onOpen(open === measure ? null : measure)}>
            <span className="monitoring__module-label">{t(`monitoring.${measure}`)}</span>
            <span className="monitoring__module-count">{new Intl.NumberFormat(i18n.language).format(total(measure))}</span>
          </button>
        ))}
        {!narrow && (
          <button type="button" className="monitoring__module" aria-pressed={open === 'waiting'}
            onClick={() => onOpen(open === 'waiting' ? null : 'waiting')}>
            <span className="monitoring__module-label">{t('monitoring.waiting')}</span>
            <span className="monitoring__module-count">{new Intl.NumberFormat(i18n.language).format(total('waiting'))}</span>
          </button>
        )}
        {!narrow && (
          <Link className="monitoring__module monitoring__module--link" to="/dashboards/decision-time">
            <span className="monitoring__module-label">{t('monitoring.decision')}</span>
            <span className="monitoring__module-count">{t('monitoring.openDecision')}</span>
          </Link>
        )}
      </div>
      {open && <MeasurePapers measure={open} year={year} activeSite={activeSite} fromMonth={fromMonth} toMonth={toMonth} />}
    </>
  );
}

function MeasurePapers({ measure, year, activeSite, fromMonth, toMonth }: {
  measure: ModuleId; year: number; activeSite: string; fromMonth?: string; toMonth?: string;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const query = useQuery({
    queryKey: ['monitoring-papers', measure, year, activeSite, fromMonth, toMonth],
    queryFn: () => queries.monitoringPapers(year, measure === 'waiting' ? 'raised' : measure, activeSite, fromMonth, toMonth),
  });
  const columns: Column<MeasurePaper>[] = [
    { key: 'number', header: t('monitoring.paper'), render: (row) => <Link to={`/documents/${row.id}`}>{row.number ?? row.typeCode}</Link> },
    { key: 'type', header: t('common.type'), render: (row) => (lang === 'ar' ? row.typeNameAr : row.typeNameEn) || row.typeCode },
    { key: 'person', header: t('monitoring.person'), render: (row) => row.personName },
    { key: 'amount', header: t('monitoring.amount'), render: (row) => row.amount ? formatAmount(row.amount, row.currency, lang) : t('monitoring.noAmount') },
    { key: 'status', header: t('common.status'), render: (row) => t(`status.${row.status}`, { defaultValue: row.status }) },
  ];
  return (
    <Card>
      <h3 className="card__title">{t('monitoring.papersTitle')}</h3>
      {query.isLoading ? <SkeletonRows label={t('common.loading')} />
        : (query.data?.items.length ?? 0) === 0 ? <EmptyState title={t('monitoring.noPapersHere')} />
        : <Table columns={columns} rows={query.data!.items} rowKey={(row) => row.id} />}
    </Card>
  );
}
