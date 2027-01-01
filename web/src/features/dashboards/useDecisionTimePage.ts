import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { appLocale } from '../../shared/format';

/**
 * His words: "average decision time: a card for each person with his photo, name, meter/percentage, and
 * the time he spent on each paper, side by side", and "export is two Excel files, not one: an additional
 * Excel named Average Decision Time containing the approver name and how long he took from when to when".
 *
 * The numbers come from the server's own step records; nothing here is estimated.
 */
export function useDecisionTimePage() {
  const { t, i18n } = useTranslation();
  const { can, activeSite } = useAuth();
  const allowed = can('dashboards');
  const query = useQuery({
    queryKey: ['decision-time', activeSite],
    queryFn: () => queries.decisionTime(activeSite),
    enabled: allowed,
  });
  const lang = appLocale(i18n.language);
  const figure = (value: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(value);
  const hours = (value: number) => value < 1 ? t('dashboard.lessThanHour') : t('dashboard.hoursValue', { hours: figure(value) });
  const moment = (iso: string) => new Intl.DateTimeFormat(lang, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
  const typeName = (row: { typeCode: string; nameEn: string; nameAr: string }) =>
    (lang === 'ar' ? row.nameAr : row.nameEn) || row.typeCode;

  const people = query.data?.people ?? [];
  // The meter is relative to the slowest person on the page, so a bar means something at a glance. When
  // even the slowest decided inside the roundest hour there is nothing to compare, and every bar is full
  // rather than empty: an empty bar beside a real decision reads as "nothing happened".
  const slowest = people.reduce((max, person) => Math.max(max, person.avgHours), 0);
  const share = (value: number) => slowest === 0 ? 100 : Math.round((value / slowest) * 100);

  /** The second Excel he asked for: one row per paper, named Average Decision Time. */
  const exportDecisionTime = () => {
    const rows: string[][] = [['person', 'role', 'paper', 'type', 'from', 'to', 'hours', 'decision', 'now_with']];
    for (const person of people) {
      for (const paper of person.papers) {
        rows.push([person.name, person.roleCode, paper.number ?? paper.documentId, paper.typeCode,
          paper.from, paper.to, String(paper.hours), paper.decision, paper.currentHolder]);
      }
    }
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `average-decision-time-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return { t, allowed, query, people, byType: query.data?.byType ?? [], truncated: query.data?.truncated ?? false,
    figure, hours, moment, typeName, share, exportDecisionTime };
}
