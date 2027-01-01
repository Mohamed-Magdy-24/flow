import type { TFunction } from 'i18next';
import type { Dispatch, SetStateAction } from 'react';
import { Button, Card, Select, type Column } from '../../design-system/components';
import { useTranslation } from 'react-i18next';
import { appLocale } from '../../shared/format';
import type { PersonMonitoring } from '../../shared/api/types';
import { formatAmount } from '../../shared/format';

/** The four things the screen measures, each with its own plain-language definition. */
export type Measure = 'raised' | 'withdrawn' | 'paid' | 'purchasing';

export const MEASURES: readonly Measure[] = ['raised', 'withdrawn', 'paid', 'purchasing'];

// The product's one money formatter: figure first, ISO code after it.
const money = (value: number, currency: string, lang: string): string => formatAmount(String(value), currency, lang);

function AmountCell({ amounts, measure, lang, t }: { amounts: PersonMonitoring['money']; measure: Measure; lang: string; t: TFunction }) {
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
}

function MeasureHeader({ label, hint }: { label: string; hint: string }) {
  return (
    <span className="monitoring__head">
      {label}
      <span className="monitoring__hint" title={hint} aria-label={hint} role="note">
        ?
      </span>
    </span>
  );
}

function DecisionCell({ hours, lang, t }: { hours: number | null; lang: string; t: TFunction }) {
  if (hours === null) return <span className="monitoring__none">{t('monitoring.noDecision')}</span>;
  // Minutes under the hour, so a decision that took four minutes does not read as "0.1 h", and hours
  // above it, with the number written in the reader's own digits.
  if (hours < 1 / 60) return <span className="monitoring__count">{t('monitoring.lessThanMinute')}</span>;
  if (hours < 1) {
    const minutes = Math.max(1, Math.round(hours * 60));
    return <span className="monitoring__count">{t('monitoring.decisionMinutes', { count: minutes })}</span>;
  }
  const value = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(hours);
  return <span className="monitoring__count">{t('monitoring.decisionHours', { value })}</span>;
}

/**
 * His words: "the normal user sees only who made papers in his department". So the narrow view is the
 * person and what he raised: no amounts, no withdrawal or spending columns, nothing that belongs to the
 * finance team's question.
 */
export function monitoringColumns(t: TFunction, lang: string, narrow = false): Column<PersonMonitoring>[] {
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
  ];
  if (narrow) {
    // The header already says "Papers raised", so the cell is the number alone: the plural phrase beside
    // it read "1 ورقة واحدة" in Arabic, which says one twice.
    columns.push({
      key: 'raised',
      header: t('monitoring.raised'),
      render: (row) => <span className="monitoring__count">{new Intl.NumberFormat(lang).format(row.counts.raised)}</span>,
    });
    return columns;
  }
  columns.push(
    ...MEASURES.map((measure) => ({
      key: measure,
      header: <MeasureHeader label={t(`monitoring.${measure}`)} hint={t(`monitoring.${measure}Hint`)} />,
      render: (row: PersonMonitoring) => (
        <span className="monitoring__cell">
          <span className="monitoring__count">{t('monitoring.paperCount', { count: row.counts[measure] })}</span>
          <AmountCell amounts={row.money} measure={measure} lang={lang} t={t} />
        </span>
      ),
    })),
    {
      key: 'waiting',
      header: <MeasureHeader label={t('monitoring.waiting')} hint={t('monitoring.waitingHint')} />,
      render: (row) => <span className="monitoring__count">{row.waitingOnThem}</span>,
    },
    {
      key: 'decision',
      header: <MeasureHeader label={t('monitoring.decision')} hint={t('monitoring.decisionHint')} />,
      render: (row) => <DecisionCell hours={row.avgDecisionHours} lang={lang} t={t} />,
    },
  );
  return columns;
}

export function MonitoringYearPicker({ year, onYear, t }: { year: number; onYear: Dispatch<SetStateAction<number>>; t: TFunction }) {
  return (
    <div className="monitoring__year">
      <Button size="sm" variant="secondary" onClick={() => onYear((y) => y - 1)} aria-label={t('monitoring.previousYear')}>
        {year - 1}
      </Button>
      <strong className="monitoring__year-value">{year}</strong>
      <Button size="sm" variant="secondary" onClick={() => onYear((y) => y + 1)} aria-label={t('monitoring.nextYear')}>
        {year + 1}
      </Button>
    </div>
  );
}

/** The month range that narrows the year: "filters beyond year only", in his words. */
export function MonitoringMonthRange({ from, to, onFrom, onTo }: {
  from: string; to: string; onFrom: (value: string) => void; onTo: (value: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = appLocale(i18n.language);
  const months = Array.from({ length: 12 }, (_, index) => {
    const name = new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(Date.UTC(2027, index, 1)));
    return { value: String(index + 1), label: name };
  });
  return (
    <div className="monitoring__months">
      <Select label={t('monitoring.fromMonth')} value={from} onChange={(event) => onFrom(event.target.value)}>
        <option value="">{t('monitoring.anyMonth')}</option>
        {months.map((month) => <option key={month.value} value={month.value}>{month.label}</option>)}
      </Select>
      <Select label={t('monitoring.toMonth')} value={to} onChange={(event) => onTo(event.target.value)}>
        <option value="">{t('monitoring.anyMonth')}</option>
        {months.map((month) => <option key={month.value} value={month.value}>{month.label}</option>)}
      </Select>
    </div>
  );
}

export function MonitoringDefinitions({ t }: { t: TFunction }) {
  return (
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
  );
}
