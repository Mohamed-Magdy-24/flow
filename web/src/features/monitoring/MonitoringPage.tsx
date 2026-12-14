import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, EmptyState, QueryError, SkeletonRows, Table, type Column } from '../../design-system/components';
import { FactoryScope } from '../../layout/FactoryScope';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import type { PersonMonitoring } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { appLocale, formatAmount } from '../../shared/format';
import './MonitoringPage.css';

// The product's one money formatter: figure first, ISO code after it.
const money = (value: number, currency: string, lang: string): string => formatAmount(String(value), currency, lang);

/** The four things the screen measures, each with its own plain-language definition. */
type Measure = 'raised' | 'withdrawn' | 'paid' | 'purchasing';

const MEASURES: readonly Measure[] = ['raised', 'withdrawn', 'paid', 'purchasing'];

/**
 * What each person did with the papers they raised, read from the documents themselves. Every
 * figure is a count or a sum of real papers; nothing here is estimated, and amounts are never added
 * across currencies because such a total could not be spent.
 */
export function MonitoringPage() {
  const { t, i18n } = useTranslation();
  const { can, activeSite } = useAuth();
  const lang = appLocale(i18n.language);
  const [year, setYear] = useState(() => new Date().getFullYear());
  const allowed = can('monitoring');

  const people = useQuery({
    queryKey: ['monitoring', year, activeSite],
    queryFn: () => api<{ year: number; items: PersonMonitoring[] }>(`/monitoring/people?year=${year}`, { siteId: activeSite }),
    enabled: allowed,
  });

  if (!allowed) return <EmptyState title={t('common.noAccessPage')} />;
  if (people.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (people.isError) return <QueryError onRetry={() => void people.refetch()} />;

  // People with nothing to show this year are left out: an empty row tells the reader nothing and
  // pushes the people who did raise papers off the screen.
  const rows = (people.data?.items ?? []).filter((row) => row.counts.raised > 0 || row.waitingOnThem > 0);

  const amountCell = (amounts: PersonMonitoring['money'], measure: Measure) => {
    if (amounts.length === 0) return <span className="monitoring__none">{t('monitoring.noAmount')}</span>;
    return (
      <span className="monitoring__money">
        {amounts.map((m) => (
          <span key={m.currency} className="monitoring__money-line">
            {money(m[measure], m.currency, lang)}
          </span>
        ))}
      </span>
    );
  };

  const columns: Column<PersonMonitoring>[] = [
    {
      key: 'person',
      header: t('monitoring.person'),
      render: (row) => (
        <span className="monitoring__person">
          <span className="monitoring__name">{row.fullName}</span>
          <span className="monitoring__meta">
            {row.publicId}
            {row.departmentNameEn || row.departmentNameAr ? ` · ${lang === 'ar' ? row.departmentNameAr : row.departmentNameEn}` : ''}
            {row.siteCodes.length > 0 ? ` · ${row.siteCodes.join(', ')}` : ''}
          </span>
        </span>
      ),
    },
    ...MEASURES.map((measure) => ({
      key: measure,
      header: (
        <span className="monitoring__head">
          {t(`monitoring.${measure}`)}
          <span className="monitoring__hint" title={t(`monitoring.${measure}Hint`)} aria-label={t(`monitoring.${measure}Hint`)} role="note">
            ?
          </span>
        </span>
      ),
      render: (row: PersonMonitoring) => (
        <span className="monitoring__cell">
          <span className="monitoring__count">{t('monitoring.paperCount', { count: row.counts[measure] })}</span>
          {amountCell(row.money, measure)}
        </span>
      ),
    })),
    {
      key: 'waiting',
      header: (
        <span className="monitoring__head">
          {t('monitoring.waiting')}
          <span className="monitoring__hint" title={t('monitoring.waitingHint')} aria-label={t('monitoring.waitingHint')} role="note">
            ?
          </span>
        </span>
      ),
      render: (row) => <span className="monitoring__count">{row.waitingOnThem}</span>,
    },
    {
      key: 'decision',
      header: (
        <span className="monitoring__head">
          {t('monitoring.decision')}
          <span className="monitoring__hint" title={t('monitoring.decisionHint')} aria-label={t('monitoring.decisionHint')} role="note">
            ?
          </span>
        </span>
      ),
      render: (row) => {
        if (row.avgDecisionHours === null) return <span className="monitoring__none">{t('monitoring.noDecision')}</span>;
        // Minutes under the hour, so a decision that took four minutes does not read as "0.1 h", and hours
        // above it, with the number written in the reader's own digits.
        if (row.avgDecisionHours < 1 / 60) return <span className="monitoring__count">{t('monitoring.lessThanMinute')}</span>;
        if (row.avgDecisionHours < 1) {
          const minutes = Math.max(1, Math.round(row.avgDecisionHours * 60));
          return <span className="monitoring__count">{t('monitoring.decisionMinutes', { count: minutes })}</span>;
        }
        const value = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(row.avgDecisionHours);
        return <span className="monitoring__count">{t('monitoring.decisionHours', { value })}</span>;
      },
    },
  ];

  return (
    <>
      <FactoryScope />
      <PageHeader title={t('monitoring.title')} subtitle={t('monitoring.subtitle')} />
      <div className="monitoring__year">
        <Button size="sm" variant="secondary" onClick={() => setYear((y) => y - 1)} aria-label={t('monitoring.previousYear')}>
          {year - 1}
        </Button>
        <strong className="monitoring__year-value">{year}</strong>
        <Button size="sm" variant="secondary" onClick={() => setYear((y) => y + 1)} aria-label={t('monitoring.nextYear')}>
          {year + 1}
        </Button>
      </div>
      <Card className="monitoring__definitions" title={t('monitoring.definitionsTitle')}>
        <ul className="monitoring__definition-list">
          {MEASURES.map((measure) => (
            <li key={measure}>
              <strong>{t(`monitoring.${measure}`)}</strong> {t(`monitoring.${measure}Hint`)}
            </li>
          ))}
          <li>
            <strong>{t('monitoring.waiting')}</strong> {t('monitoring.waitingHint')}
          </li>
          <li>
            <strong>{t('monitoring.decision')}</strong> {t('monitoring.decisionHint')}
          </li>
        </ul>
        <p className="monitoring__note">{t('monitoring.currencyNote')}</p>
      </Card>
      {rows.length === 0 ? (
        <EmptyState title={t('monitoring.empty')} body={t('monitoring.emptyHint')} />
      ) : (
        <>
          <Table columns={columns} rows={rows} rowKey={(row) => row.userId} />
          <p className="monitoring__note">{t('monitoring.onlyActive')}</p>
        </>
      )}
    </>
  );
}
