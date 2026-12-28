import { createHmac, timingSafeEqual } from 'node:crypto';
import type pg from 'pg';
import { normalizePhone } from './whatsapp.js';

/**
 * WhatsApp delivery receipts (#63). Sending through the Cloud API only
 * proves Meta accepted the message; delivered/read/failed arrive later on
 * the webhook. Each accepted send is recorded by its provider message id
 * (recipient kept masked — the ledger never stores a full phone number),
 * and signed receipts move it forward: sent → delivered → read, or failed.
 * Receipts are monotonic, so a late or replayed webhook can never move a
 * read message backwards. A receipt for an unknown id (sent before this
 * ledger existed, or by another system on the same number) still lands,
 * so the list shows what Meta reports rather than only what Flow sent.
 */
export const WhatsAppDeliveryStatus = {
  Sent: 'sent', Delivered: 'delivered', Read: 'read', Failed: 'failed',
} as const;
export type WhatsAppDeliveryStatus = (typeof WhatsAppDeliveryStatus)[keyof typeof WhatsAppDeliveryStatus];

export interface WhatsAppDelivery {
  id: string;
  status: WhatsAppDeliveryStatus;
  recipientMasked: string;
  senderName: string | null;
  errorCode: string | null;
  sentAt: string;
  updatedAt: string;
}

export interface WhatsAppReceipt {
  providerMessageId: string;
  status: WhatsAppDeliveryStatus;
  recipientMasked: string;
  errorCode: string | null;
  at: Date | null;
}

/** Last four digits only; enough to recognise the recipient, never to dial. */
export function maskPhone(phone: string): string {
  const digits = normalizePhone(phone) ?? phone.replace(/[^\d]/g, '');
  return digits.length >= 4 ? `•••${digits.slice(-4)}` : '•••';
}

const isRecord = (v: unknown): v is { [k: string]: unknown } =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** The status receipts inside a Meta webhook body; anything else is ignored. */
export function parseWhatsAppReceipts(body: unknown): WhatsAppReceipt[] {
  if (!isRecord(body) || body.object !== 'whatsapp_business_account' || !Array.isArray(body.entry)) return [];
  const out: WhatsAppReceipt[] = [];
  for (const entry of body.entry.slice(0, 20)) {
    if (!isRecord(entry) || !Array.isArray(entry.changes)) continue;
    for (const change of entry.changes.slice(0, 20)) {
      if (!isRecord(change) || !isRecord(change.value) || !Array.isArray(change.value.statuses)) continue;
      for (const raw of change.value.statuses.slice(0, 100)) {
        if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id || raw.id.length > 200) continue;
        const status = Object.values(WhatsAppDeliveryStatus).find((s) => s === raw.status);
        if (!status) continue;
        const errors = Array.isArray(raw.errors) ? raw.errors : [];
        const first = errors.find(isRecord);
        const seconds = typeof raw.timestamp === 'string' ? Number(raw.timestamp) : NaN;
        out.push({
          providerMessageId: raw.id,
          status,
          recipientMasked: maskPhone(typeof raw.recipient_id === 'string' ? raw.recipient_id : ''),
          errorCode: first && (typeof first.code === 'number' || typeof first.code === 'string')
            ? String(first.code).slice(0, 32) : null,
          at: Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000) : null,
        });
      }
    }
  }
  return out;
}

/** Constant-time check of Meta's X-Hub-Signature-256 over the raw body. */
export function whatsAppSignatureValid(appSecret: string, rawBody: Buffer, header: string | undefined): boolean {
  if (!appSecret || !header?.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', appSecret).update(rawBody).digest();
  const given = Buffer.from(header.slice('sha256='.length), 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Constant-time check of the verify token Meta echoes on subscription. */
export function whatsAppVerifyTokenValid(expected: string, given: string | undefined): boolean {
  if (!expected || !given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export class WhatsAppDeliveries {
  constructor(private readonly pool: pg.Pool) {}

  async recordSent(senderId: string, phone: string, providerMessageId: string | null): Promise<void> {
    if (!providerMessageId) return;
    await this.pool.query(
      `INSERT INTO whatsapp_deliveries (provider_message_id, sender_id, recipient_masked, status)
       VALUES ($1, $2, $3, 'sent') ON CONFLICT (provider_message_id) DO NOTHING`,
      [providerMessageId.slice(0, 200), senderId, maskPhone(phone)],
    );
  }

  /** Applies receipts monotonically; returns how many rows moved. */
  async applyReceipts(receipts: readonly WhatsAppReceipt[]): Promise<number> {
    let moved = 0;
    for (const receipt of receipts) {
      const r = await this.pool.query(
        `INSERT INTO whatsapp_deliveries (provider_message_id, recipient_masked, status, error_code, status_at)
         VALUES ($1, $2, $3, $4, COALESCE($5, now()))
         ON CONFLICT (provider_message_id) DO UPDATE SET
           status = EXCLUDED.status, error_code = EXCLUDED.error_code,
           status_at = EXCLUDED.status_at, updated_at = now()
         WHERE CASE whatsapp_deliveries.status
                 WHEN 'read' THEN 3 WHEN 'delivered' THEN 2 WHEN 'failed' THEN 1 ELSE 0 END
             < CASE EXCLUDED.status
                 WHEN 'read' THEN 3 WHEN 'delivered' THEN 2 WHEN 'failed' THEN 1 ELSE 0 END
         RETURNING id`,
        [receipt.providerMessageId, receipt.recipientMasked, receipt.status, receipt.errorCode, receipt.at],
      );
      moved += r.rowCount ?? 0;
    }
    return moved;
  }

  async list(limit = 20): Promise<WhatsAppDelivery[]> {
    const r = await this.pool.query(
      `SELECT d.id, d.status, d.recipient_masked, d.error_code, d.created_at, d.updated_at,
              u.full_name AS sender_name
         FROM whatsapp_deliveries d LEFT JOIN users u ON u.id = d.sender_id
        ORDER BY d.created_at DESC LIMIT $1`,
      [Math.min(Math.max(limit, 1), 100)],
    );
    return r.rows.map((x) => ({
      id: x.id as string,
      status: x.status as WhatsAppDeliveryStatus,
      recipientMasked: x.recipient_masked as string,
      senderName: (x.sender_name as string | null) ?? null,
      errorCode: (x.error_code as string | null) ?? null,
      sentAt: (x.created_at as Date).toISOString(),
      updatedAt: (x.updated_at as Date).toISOString(),
    }));
  }
}
