import { useTranslation } from 'react-i18next';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { queries } from '../../../shared/api/queries';
export function useDocumentExport(scope: 'mine' | 'visible', params: URLSearchParams, activeSite: string) {
  const { t } = useTranslation();
  const { state, setter } = useViewModelState({ exporting: false });
  const { exporting } = state; const setExporting = setter('exporting');
  const exportCsv = async () => {
    setExporting(true);
    try {
      const rows: string[][] = [['number', 'type', 'summary', 'amount', 'currency', 'status', 'step', 'waiting_for', 'factory', 'created_by', 'updated_at']];
      for (let page = 1; page <= 5; page += 1) {
        const requestParams = new URLSearchParams(params);
        requestParams.set('scope', scope); requestParams.set('page', String(page));
        requestParams.set('page_size', '100'); requestParams.set('export', '1');
        const response = await queries.documents(requestParams, activeSite);
        for (const document of response.items) {
          rows.push([
            document.number ?? '', t(`docTypes.${document.typeCode}`, { defaultValue: document.typeCode }),
            document.summary, document.amount ?? '', document.currency ?? '',
            t(`status.${document.status}`, { defaultValue: document.status }),
            document.currentStep !== null && document.stepTotal !== null ? `${document.currentStep}/${document.stepTotal}` : '',
            document.stepRole ? t(`roles.${document.stepRole}`, { defaultValue: document.stepRole }) : '',
            document.siteCode, document.creatorName, document.updatedAt,
          ]);
        }
        if (response.items.length < 100) break;
      }
      downloadCsv(rows);
    } finally {
      setExporting(false);
    }
  };
  return { exporting, exportCsv };
}

function downloadCsv(rows: string[][]): void {
  const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `flow-documents-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}
