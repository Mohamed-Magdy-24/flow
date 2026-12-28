import { describe, expect, it } from 'vitest';
import {
  demoTenantToggle, imapStatusText, reportDownload, whatsAppParameters, whatsAppParametersValid,
  whatsAppStatusText, type ImapStatusDto,
} from './productivityDto';

describe('productivity downloads', () => {
  it('builds report and audit export urls per format', () => {
    expect(reportDownload('/reports/departments', 'xlsx', 'papers-by-department')).toEqual({
      url: '/reports/departments?format=xlsx',
      fileName: 'papers-by-department.xlsx',
    });
    expect(reportDownload('/audit-log/export', 'pdf', 'audit-log').fileName).toBe('audit-log.pdf');
  });
  it('toggles the demo location from its reported state', () => {
    expect(demoTenantToggle(undefined)).toBe('tenant_on');
    expect(demoTenantToggle({ demoDrafts: 0, demoTenant: null })).toBe('tenant_on');
    expect(demoTenantToggle({ demoDrafts: 2, demoTenant: { code: 'DEMO', active: true } })).toBe('tenant_off');
    expect(demoTenantToggle({ demoDrafts: 0, demoTenant: { code: 'DEMO', active: false } })).toBe('tenant_on');
  });
  it('reads mailbox poller status honestly', () => {
    const base: ImapStatusDto = {
      configured: false, enabled: false, tls: 'implicit', requireSenderAuth: true,
      missing: ['EMAIL_IMAP_HOST'], pollSeconds: 60, lastPollAt: null, lastSuccessAt: null,
      lastErrorCategory: null, consecutiveFailures: 0, nextPollAt: null, lastResult: null,
    };
    expect(imapStatusText(undefined)).toBe('loading');
    expect(imapStatusText(base)).toBe('missing');
    expect(imapStatusText({ ...base, configured: true, missing: [] })).toBe('configuredOff');
    expect(imapStatusText({ ...base, configured: true, enabled: true, missing: [] })).toBe('polling');
  });
  it('reads whatsapp status honestly', () => {
    expect(whatsAppStatusText(undefined)).toBe('loading');
    expect(whatsAppStatusText({ configured: false, missing: ['WHATSAPP_ACCESS_TOKEN'] })).toBe('missing');
    expect(whatsAppStatusText({ configured: true, templateName: 'paper_awaits' })).toBe('ready');
  });
  it('reads template values one per line, in order, within the caps', () => {
    expect(whatsAppParameters(' CDV-1 \n\nMagdy  Aly \n')).toEqual(['CDV-1', 'Magdy Aly']);
    expect(whatsAppParameters('')).toEqual([]);
    expect(whatsAppParametersValid(['CDV-1'])).toBe(true);
    expect(whatsAppParametersValid(Array(11).fill('x'))).toBe(false);
    expect(whatsAppParametersValid(['x'.repeat(501)])).toBe(false);
  });
});
