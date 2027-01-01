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
  templateLanguage?: string;
  maxParameters?: number;
  /** Delivery-receipt webhook (#63) has its secret + verify token set. */
  webhookConfigured?: boolean;
}

export const WhatsAppDeliveryState = {
  Sent: 'sent', Delivered: 'delivered', Read: 'read', Failed: 'failed',
} as const;
export type WhatsAppDeliveryState = typeof WhatsAppDeliveryState[keyof typeof WhatsAppDeliveryState];

export interface WhatsAppDeliveryDto {
  id: string;
  status: WhatsAppDeliveryState;
  recipientMasked: string;
  senderName: string | null;
  errorCode: string | null;
  sentAt: string;
  updatedAt: string;
}

/** WhatsApp readiness as a named state, not a bare string compared at render. */
export const WhatsAppReadiness = { Ready: 'ready', Missing: 'missing', Loading: 'loading' } as const;
export type WhatsAppReadiness = typeof WhatsAppReadiness[keyof typeof WhatsAppReadiness];

export function whatsAppStatusText(status: WhatsAppStatusDto | undefined): WhatsAppReadiness {
  if (!status) return WhatsAppReadiness.Loading;
  return status.configured ? WhatsAppReadiness.Ready : WhatsAppReadiness.Missing;
}

/** Template body-variable caps, mirroring the server's refusal. */
export const WHATSAPP_PARAMETER_MAX = 10;
export const WHATSAPP_PARAMETER_TEXT_MAX = 500;

/**
 * The template values typed one per line, in template order. Blank
 * lines carry no value and are dropped; whitespace inside a value is
 * collapsed the way the server (and Meta) require. Over the caps the
 * list is returned whole so the screen can refuse before sending.
 */
export function whatsAppParameters(text: string): string[] {
  return text.split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

export function whatsAppParametersValid(parameters: readonly string[]): boolean {
  return parameters.length <= WHATSAPP_PARAMETER_MAX
    && parameters.every((value) => value.length <= WHATSAPP_PARAMETER_TEXT_MAX);
}

export interface DemoDataDto {
  demoDrafts: number;
  /** The demo location (#51); null until a top approver first turns it on. */
  demoTenant: { code: string; active: boolean } | null;
}

export type DemoAction = 'create' | 'remove' | 'tenant_on' | 'tenant_off';

/** The toggle action the demo-location button sends for the current state. */
export function demoTenantToggle(status: DemoDataDto | undefined): DemoAction {
  return status?.demoTenant?.active ? 'tenant_off' : 'tenant_on';
}

export interface ImapStatusDto {
  configured: boolean;
  enabled: boolean;
  tls: 'implicit' | 'starttls' | 'none';
  requireSenderAuth: boolean;
  missing: string[];
  pollSeconds: number;
  lastPollAt: string | null;
  lastSuccessAt: string | null;
  lastErrorCategory: string | null;
  consecutiveFailures: number;
  nextPollAt: string | null;
  lastResult: { unseen: number; created: number; replayed: number; failed: number; oversize: number } | null;
}

/** Mailbox-poller readiness as a named state, not bare booleans compared at render. */
export const ImapReadiness = { Polling: 'polling', ConfiguredOff: 'configuredOff', Missing: 'missing', Loading: 'loading' } as const;
export type ImapReadiness = typeof ImapReadiness[keyof typeof ImapReadiness];

export function imapStatusText(status: ImapStatusDto | undefined): ImapReadiness {
  if (!status) return ImapReadiness.Loading;
  if (!status.configured) return ImapReadiness.Missing;
  return status.enabled ? ImapReadiness.Polling : ImapReadiness.ConfiguredOff;
}

/**
 * The report downloads on Reports and tools are closed to a person who may not export reports: the
 * server refuses them, so offering the button would be a dead end (his rule: never show a feature a
 * role cannot use). The same capability the paper list uses for its export decides it.
 */
export const showsReportDownloads = (can: (action: string) => boolean): boolean => can('reports.export');
