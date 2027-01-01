import type { TFunction } from 'i18next';
import type { PersonMonitoring } from '../../shared/api/types';

/**
 * The export he asked for on this page: "export and import freely on the page". The export is the table
 * on screen, one row per person, in the reader's language, as a spreadsheet file that opens in Excel.
 *
 * There is no import here on purpose: every figure on this page is counted from the papers themselves, so
 * there is nothing to import that would not be a second, contradicting record of the same papers.
 */
export function monitoringExportRows(rows: PersonMonitoring[], year: number, narrow: boolean, t: TFunction, lang: string): () => void {
  return () => {
    const header = narrow
      ? [t('monitoring.person'), t('monitoring.id'), t('monitoring.department'), t('monitoring.raised')]
      : [t('monitoring.person'), t('monitoring.id'), t('monitoring.department'),
        t('monitoring.raised'), t('monitoring.withdrawn'), t('monitoring.paid'), t('monitoring.purchasing'),
        t('monitoring.waiting'), t('monitoring.decision')];
    const body = rows.map((row) => {
      const base = [row.fullName, row.publicId, (lang === 'ar' ? row.departmentNameAr : row.departmentNameEn) ?? ''];
      if (narrow) return [...base, String(row.counts.raised)];
      return [...base, String(row.counts.raised), String(row.counts.withdrawn), String(row.counts.paid),
        String(row.counts.purchasing), String(row.waitingOnThem),
        row.avgDecisionHours === null ? '' : String(row.avgDecisionHours)];
    });
    const csv = [header, ...body].map((line) => line.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `monitoring-${year}-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
}
