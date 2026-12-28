import { Button } from '../../design-system/components';
import { REPORT_FORMATS, reportDownload, type ReportFormat } from './productivityDto';

interface ReportDownload {
  isPending: boolean;
  mutate: (target: { url: string; fileName: string }) => void;
}

/** The CSV/XLSX/PDF buttons beside one report name; the page only renders them. */
export function ReportFormatButtons({ path, stem, download }: {
  path: string;
  stem: string;
  download: ReportDownload;
}) {
  return (
    <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
      {REPORT_FORMATS.map((format: ReportFormat) => (
        <Button
          key={format}
          variant="secondary"
          loading={download.isPending}
          onClick={() => download.mutate(reportDownload(path, format, stem))}
        >
          {format.toUpperCase()}
        </Button>
      ))}
    </span>
  );
}
