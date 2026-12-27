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

/** WhatsApp readiness as a named state, not a bare string compared at render. */
export const WhatsAppReadiness = { Ready: 'ready', Missing: 'missing', Loading: 'loading' } as const;
export type WhatsAppReadiness = typeof WhatsAppReadiness[keyof typeof WhatsAppReadiness];

export function whatsAppStatusText(status: WhatsAppStatusDto | undefined): WhatsAppReadiness {
  if (!status) return WhatsAppReadiness.Loading;
  return status.configured ? WhatsAppReadiness.Ready : WhatsAppReadiness.Missing;
}
