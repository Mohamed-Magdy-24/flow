export interface SetupStepDto {
  key: string;
  titleEn: string;
  titleAr: string;
  path: string;
  done: boolean;
  required: boolean;
  count: number;
}

export interface SetupStateDto {
  steps: SetupStepDto[];
  percentComplete: number;
  ready: boolean;
  nextStepKey: string | null;
}

export type ReportFormat = 'csv' | 'xlsx' | 'pdf';

export const REPORT_FORMATS: readonly ReportFormat[] = ['csv', 'xlsx', 'pdf'];

export function reportDownload(path: string, format: ReportFormat, stem: string): { url: string; fileName: string } {
  return { url: `${path}?format=${format}`, fileName: `${stem}.${format}` };
}

export interface WhatsAppStatusDto {
  configured: boolean;
  missing?: string[];
  templateName?: string;
}

export function whatsAppStatusText(status: WhatsAppStatusDto | undefined): 'ready' | 'missing' | 'loading' {
  if (!status) return 'loading';
  return status.configured ? 'ready' : 'missing';
}
