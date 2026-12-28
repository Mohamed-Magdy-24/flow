import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  maskPhone, parseWhatsAppReceipts, whatsAppSignatureValid, whatsAppVerifyTokenValid,
} from '../../src/application/productivity/whatsapp-deliveries.js';
import { whatsAppStatus } from '../../src/application/productivity/whatsapp.js';
import { configurationFile } from '../../src/domain/configuration-file.js';

const receiptBody = (status: string) => ({
  object: 'whatsapp_business_account',
  entry: [{ changes: [{ value: { statuses: [{
    id: 'wamid.1', status, timestamp: '1767225600', recipient_id: '201001234567',
    ...(status === 'failed' ? { errors: [{ code: 131047, title: 'Re-engagement message' }] } : {}),
  }] } }] }],
});

describe('whatsapp delivery receipts (#63)', () => {
  it('parses Meta status receipts and masks the recipient', () => {
    expect(parseWhatsAppReceipts(receiptBody('delivered'))).toEqual([{
      providerMessageId: 'wamid.1', status: 'delivered', recipientMasked: '•••4567',
      errorCode: null, at: new Date(1767225600 * 1000),
    }]);
    expect(parseWhatsAppReceipts(receiptBody('failed'))[0]?.errorCode).toBe('131047');
    expect(maskPhone('+20 100-123-4567')).toBe('•••4567');
  });

  it('ignores anything that is not a status receipt', () => {
    expect(parseWhatsAppReceipts(null)).toEqual([]);
    expect(parseWhatsAppReceipts({ object: 'page', entry: [] })).toEqual([]);
    expect(parseWhatsAppReceipts(receiptBody('deleted'))).toEqual([]);
    expect(parseWhatsAppReceipts({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { messages: [{ id: 'x' }] } }] }] })).toEqual([]);
  });

  it('verifies the webhook HMAC and verify token, failing closed', () => {
    const raw = Buffer.from(JSON.stringify(receiptBody('read')));
    const signature = `sha256=${createHmac('sha256', 'app-secret').update(raw).digest('hex')}`;
    expect(whatsAppSignatureValid('app-secret', raw, signature)).toBe(true);
    expect(whatsAppSignatureValid('app-secret', Buffer.from('{}'), signature)).toBe(false);
    expect(whatsAppSignatureValid('', raw, signature)).toBe(false);
    expect(whatsAppSignatureValid('app-secret', raw, undefined)).toBe(false);
    expect(whatsAppVerifyTokenValid('chosen-token', 'chosen-token')).toBe(true);
    expect(whatsAppVerifyTokenValid('chosen-token', 'other-token!')).toBe(false);
    expect(whatsAppVerifyTokenValid('', '')).toBe(false);
  });

  it('reports webhook readiness without naming any secret value', () => {
    expect(whatsAppStatus({}).webhookConfigured).toBe(false);
    expect(whatsAppStatus({ appSecret: 's', webhookVerifyToken: 'v' }).webhookConfigured).toBe(true);
    expect(JSON.stringify(whatsAppStatus({ appSecret: 's', webhookVerifyToken: 'v' }))).not.toContain('"s"');
  });
});

describe('operational configuration sections (#59)', () => {
  const base = {
    format: 'flow.configuration', version: 1, exportedAt: '2026-12-28T00:00:00.000Z',
    factories: [], departments: [], cycles: [], documentTypes: [], accounts: [], budgets: [],
  };

  it('accepts destinations, SoD rules and quiet hours with no status or secret field', () => {
    const parsed = configurationFile.safeParse({
      ...base,
      outboundDestinations: [{ scheme: 'http', host: 'nav', port: 7048, basePath: '/DynamicsNAV/OData', allowPrivate: true, purpose: 'odata_source' }],
      sodRules: [{ action: 'approve', creatorRole: '*', approverRole: '*', enabled: true }],
      notificationPrefs: [{ email: 'Sara@Example.com', enabled: true, startMinute: 1320, endMinute: 420, timeZone: 'Africa/Cairo', digestMinutes: 60 }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.notificationPrefs?.[0]?.email).toBe('sara@example.com');
  });

  it('refuses a destination that smuggles approval or credentials', () => {
    const dest = { scheme: 'https', host: 'example.com', port: 443, basePath: '/', allowPrivate: false, purpose: 'manual' };
    expect(configurationFile.safeParse({ ...base, outboundDestinations: [{ ...dest, status: 'approved' }] }).success).toBe(false);
    expect(configurationFile.safeParse({ ...base, outboundDestinations: [{ ...dest, host: 'user:pass@example.com' }] }).success).toBe(false);
    expect(configurationFile.safeParse({ ...base, outboundDestinations: [{ ...dest, basePath: '/x/' }] }).success).toBe(false);
    expect(configurationFile.safeParse({ ...base, sodRules: [{ action: 'approve', creatorRole: 'Bad Role', approverRole: '*', enabled: true }] }).success).toBe(false);
    expect(configurationFile.safeParse({ ...base, notificationPrefs: [{ email: 'a@example.com', enabled: true, startMinute: 0, endMinute: 60, timeZone: 'UTC', digestMinutes: 30 }] }).success).toBe(false);
  });
});
