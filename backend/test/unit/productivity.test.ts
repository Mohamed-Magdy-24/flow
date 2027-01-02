import { describe, expect, it, vi } from 'vitest';
import { parseEmailPaper } from '../../src/application/productivity/email-paper.js';
import { actOnNotification, notificationActions, pushActionPayload } from '../../src/application/productivity/notification-action.js';
import { csvCell, toCsv, toPdf, toXlsx } from '../../src/application/productivity/tabular-export.js';

const RAW = [
  'From: Sara <sara@example.com>',
  'Subject: [cdv] Office supplies',
  'Message-ID: <abc-123@example.com>',
  'Content-Type: multipart/mixed; boundary="x"',
  '',
  'amount: 1250.50',
  'currency: egp',
  'vendor: Nile Co',
  'Content-Disposition: attachment; filename="invoice.pdf"',
].join('\r\n');

describe('email-to-paper', () => {
  it('parses type, amount, sender, attachments and a stable dedupe key', () => {
    const parsed = parseEmailPaper(RAW);
    expect(parsed.typeCode).toBe('CDV');
    expect(parsed.summary).toBe('Office supplies');
    expect(parsed.amount).toBe('1250.50');
    expect(parsed.currency).toBe('EGP');
    expect(parsed.from).toBe('sara@example.com');
    expect(parsed.payload.vendor).toBe('Nile Co');
    expect(parsed.attachments).toEqual([{ filename: 'invoice.pdf', contentType: 'application/octet-stream' }]);
    expect(parseEmailPaper(RAW).dedupeKey).toBe(parsed.dedupeKey);
  });

  it('decodes attachment files from a multipart message and keeps fields out of them', () => {
    const pdf = Buffer.from('%PDF-1.4 demo');
    const raw = [
      'From: sara@example.com',
      'Subject: [CDV] With file',
      'Content-Type: multipart/mixed; boundary="bb"',
      '',
      '--bb',
      'Content-Type: text/plain',
      '',
      'amount: 10',
      '--bb',
      'Content-Type: application/pdf; name="invoice.pdf"',
      'Content-Disposition: attachment; filename="invoice.pdf"',
      'Content-Transfer-Encoding: base64',
      '',
      pdf.toString('base64'),
      '--bb--',
    ].join('\r\n');
    const parsed = parseEmailPaper(raw);
    expect(parsed.amount).toBe('10');
    expect(parsed.attachmentFiles).toHaveLength(1);
    expect(parsed.attachmentFiles[0]!.filename).toBe('invoice.pdf');
    expect(parsed.attachmentFiles[0]!.contentType).toBe('application/pdf');
    expect(parsed.attachmentFiles[0]!.data.equals(pdf)).toBe(true);
    expect(parsed.attachments).toEqual([{ filename: 'invoice.pdf', contentType: 'application/pdf' }]);
  });
  it('rejects an oversized message and ignores a malformed amount', () => {
    expect(() => parseEmailPaper('x'.repeat(1_000_001))).toThrow(/too large/);
    expect(parseEmailPaper('Subject: Hi\n\namount: lots').amount).toBeNull();
  });
});

describe('approve from notification', () => {
  const principal = { id: 'u1' } as never;
  const notification = { id: 'n1', documentId: 'd1', event: 'awaiting_action', payload: {} };
  it('offers actions only on actionable paper notifications', () => {
    expect(notificationActions(notification)).toEqual(['approve', 'return']);
    expect(notificationActions({ documentId: 'd1', event: 'approved' })).toEqual([]);
    expect(notificationActions({ documentId: null, event: 'awaiting_action' })).toEqual([]);
    expect(pushActionPayload(notification).category).toBe('paper_approval');
  });
  it('approves through the lifecycle and marks the notification read', async () => {
    const deps = { approve: vi.fn(async () => true), returnDocument: vi.fn(async () => true), markRead: vi.fn(async () => true) };
    await actOnNotification(deps, principal, notification, 'approve', 3);
    expect(deps.approve).toHaveBeenCalledWith(principal, 'd1', 3);
    expect(deps.markRead).toHaveBeenCalledWith('u1', 'n1');
  });
  it('requires a reason to return and refuses non-actionable notifications', async () => {
    const deps = { approve: vi.fn(async () => true), returnDocument: vi.fn(async () => true), markRead: vi.fn(async () => true) };
    await expect(actOnNotification(deps, principal, notification, 'return', 3)).rejects.toThrow(/why/);
    await expect(actOnNotification(deps, principal, { ...notification, event: 'approved' }, 'approve', 3)).rejects.toThrow(/does not offer/);
  });
});

describe('tabular export (audit + reports)', () => {
  const table = { title: 'Report', headers: ['Name', 'Count'], rows: [['=SUM(A1)', 3], ['قسم, "أ"', null]] as const };
  it('escapes CSV formulas, quotes and adds a BOM for Excel', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    const csv = toCsv(table).toString('utf8');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"قسم, ""أ"""');
  });
  it('builds a real xlsx zip and a pdf', async () => {
    const xlsx = toXlsx(table);
    expect(xlsx.subarray(0, 2).toString()).toBe('PK');
    expect(xlsx.toString('utf8')).toContain('xl/worksheets/sheet1.xml');
    expect(xlsx.toString('utf8')).toContain('<v>3</v>');
    const pdf = await toPdf(table);
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  });
});
