/**
 * The QR on an ETA document.
 *
 * ETA's invoice JSON has no QR field: the QR is printed on the document, and the one ETA itself
 * prints points at a temporary anonymous API that lets a reader check the document without a
 * taxpayer account (sdk.invoicing.eta.gov.eg/einvoicingapi/10-get-document-printout/). That link is
 * built from the document's ETA-assigned UUID and its long id, which exist only after ETA has
 * accepted the document.
 *
 * So this module does not invent a QR at generation time. Before submission there is nothing to
 * point at, and the payload says so. After submission the payload is the configured verification
 * URL with the identifiers filled in. The URL template is configuration because ETA publishes the
 * identifiers and the existence of the anonymous API, but not the invoice URL pattern as a fixed
 * template in its public SDK documentation; an installation that has not set one gets "pending"
 * rather than a guessed link.
 */
export interface QrInput {
  /** The UUID ETA assigned on acceptance, not Flow's own internal uuid. */
  readonly etaUuid: string | null;
  /** The long id ETA assigned on acceptance. */
  readonly longId: string | null;
  /** A URL template with {uuid} and {longId} placeholders, from the installation's configuration. */
  readonly template: string | null;
}

/** Why a QR cannot be produced yet, so a screen can say it in the reader's own language. */
export type QrPendingCode = 'awaiting-eta-uuid' | 'no-template' | 'template-invalid' | 'awaiting-long-id';

/** A QR is either waiting on ETA or ready to print. */
export const QrStatus = { Pending: 'pending', Ready: 'ready' } as const;
export type QrStatus = (typeof QrStatus)[keyof typeof QrStatus];

export type QrPayload =
  | { readonly status: typeof QrStatus.Pending; readonly code: QrPendingCode; readonly reason: string }
  | { readonly status: typeof QrStatus.Ready; readonly value: string; readonly encoding: 'url' };

export function qrPayload(input: QrInput): QrPayload {
  if (!input.etaUuid) {
    return { status: QrStatus.Pending, code: 'awaiting-eta-uuid', reason: 'ETA has not assigned a document UUID yet: the QR appears after the document is accepted' };
  }
  const template = input.template?.trim();
  if (!template) {
    return { status: QrStatus.Pending, code: 'no-template', reason: 'No ETA verification URL template is configured for this installation' };
  }
  if (!template.includes('{uuid}')) {
    return { status: QrStatus.Pending, code: 'template-invalid', reason: 'The configured ETA verification URL template has no {uuid} placeholder' };
  }
  const longId = input.longId ?? '';
  if (template.includes('{longId}') && longId.length === 0) {
    return { status: QrStatus.Pending, code: 'awaiting-long-id', reason: 'ETA has not assigned a long id yet' };
  }
  const value = template.replace(/\{uuid\}/g, encodeURIComponent(input.etaUuid)).replace(/\{longId\}/g, encodeURIComponent(longId));
  return { status: QrStatus.Ready, value, encoding: 'url' };
}
