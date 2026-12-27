import { describe, expect, it } from 'vitest';
import { reportDownload, whatsAppStatusText } from './productivityDto';

describe('productivity downloads', () => {
  it('builds report and audit export urls per format', () => {
    expect(reportDownload('/reports/departments', 'xlsx', 'papers-by-department')).toEqual({
      url: '/reports/departments?format=xlsx',
      fileName: 'papers-by-department.xlsx',
    });
    expect(reportDownload('/audit-log/export', 'pdf', 'audit-log').fileName).toBe('audit-log.pdf');
  });
  it('reads whatsapp status honestly', () => {
    expect(whatsAppStatusText(undefined)).toBe('loading');
    expect(whatsAppStatusText({ configured: false, missing: ['WHATSAPP_ACCESS_TOKEN'] })).toBe('missing');
    expect(whatsAppStatusText({ configured: true, templateName: 'paper_awaits' })).toBe('ready');
  });
});
