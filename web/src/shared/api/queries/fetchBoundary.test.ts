import { beforeEach, describe, expect, it, vi } from 'vitest';

const client = vi.hoisted(() => ({
  api: vi.fn(async () => ({})),
  uploadFile: vi.fn(async () => ({})),
  downloadFile: vi.fn(async () => undefined),
  fetchBlobUrl: vi.fn(async () => 'blob:x'),
}));
vi.mock('../client', () => client);

import { queries } from './Queries';

/**
 * The fetch boundary: components and hooks name an operation, and the exact
 * path, method, body and request flags live here. These pin the wire shape
 * the screens used to inline, so moving a call behind `queries` cannot
 * quietly change what is sent.
 */
describe('queries fetch boundary', () => {
  beforeEach(() => vi.clearAllMocks());

  it('keeps account writes on their exact paths and flags', async () => {
    await queries.updateMe({ locale: 'ar' });
    expect(client.api).toHaveBeenCalledWith('/me', { method: 'PATCH', body: { locale: 'ar' } });
    await queries.totpDisable('pw', '123456');
    expect(client.api).toHaveBeenCalledWith('/me/totp/disable', {
      method: 'POST', withCookies: true, body: { password: 'pw', code: '123456' },
    });
    await queries.changePassword('old', 'new-password');
    expect(client.api).toHaveBeenCalledWith('/me/password', {
      method: 'POST', withCookies: true,
      body: { currentPassword: 'old', newPassword: 'new-password' },
    });
    await queries.oidcStart(true);
    expect(client.api).toHaveBeenCalledWith('/auth/oidc/start', {
      method: 'POST', anonymous: true, withCookies: true, body: { client: 'web', rememberMe: true },
    });
    await queries.directory();
    expect(client.api).toHaveBeenCalledWith('/directory');
  });

  it('keeps document actions, idempotency keys and attachment slots exact', async () => {
    await queries.documentAction('d1', 'return', { version: 3, comment: 'x' }, 'key-1');
    expect(client.api).toHaveBeenCalledWith('/documents/d1/return', {
      method: 'POST', body: { version: 3, comment: 'x' }, idempotencyKey: 'key-1',
    });
    await queries.createDocument({ summary: 's' }, 'key-2');
    expect(client.api).toHaveBeenCalledWith('/documents', {
      method: 'POST', body: { summary: 's' }, idempotencyKey: 'key-2',
    });
    await queries.followPaper('d1', false);
    expect(client.api).toHaveBeenCalledWith('/documents/d1/follow', { method: 'DELETE', body: {} });
    await queries.deleteRecurring('r1');
    expect(client.api).toHaveBeenCalledWith('/recurring-papers/r1', { method: 'DELETE', body: {} });
    const file = new File(['x'], 'a.pdf');
    await queries.uploadAttachment('d1', file, 'slot 1');
    expect(client.uploadFile).toHaveBeenCalledWith('/documents/d1/attachments?slot=slot%201', file);
    await queries.uploadAttachment('d1', file, null);
    expect(client.uploadFile).toHaveBeenCalledWith('/documents/d1/attachments', file);
    await queries.downloadDocumentPdfForm('d1', 'inputs', 'n-inputs.pdf');
    expect(client.downloadFile).toHaveBeenCalledWith('/documents/d1/pdf-form?mode=inputs', 'n-inputs.pdf');
    await queries.mySignatureBlob();
    expect(client.fetchBlobUrl).toHaveBeenCalledWith('/me/signature');
  });

  it('keeps ETA site scoping and encoding exact', async () => {
    await queries.etaTaxCodes(undefined);
    expect(client.api).toHaveBeenCalledWith('/eta/tax-codes?siteId=undefined');
    await queries.deleteEtaTaxCode('s1', 'T 1', 'V/9');
    expect(client.api).toHaveBeenCalledWith('/eta/tax-codes/T%201/V%2F9?siteId=s1', { method: 'DELETE' });
    await queries.etaSubmit('d1');
    expect(client.api).toHaveBeenCalledWith('/documents/d1/eta/submit', { method: 'POST' });
  });

  it('keeps admin import dry-run and idempotency behaviour exact', async () => {
    await queries.importConfiguration({ a: 1 }, true);
    expect(client.api).toHaveBeenCalledWith('/configuration/import', {
      method: 'POST', body: { file: { a: 1 }, dryRun: true },
    });
    await queries.applyConfigurationImport({ a: 1 });
    expect(client.api).toHaveBeenCalledWith('/configuration/import', {
      method: 'POST', body: { file: { a: 1 }, dryRun: false },
    });
    await queries.csvImport({ kind: 'users', csv: 'x', dryRun: true }, null);
    expect(client.api).toHaveBeenCalledWith('/csv-import', {
      method: 'POST', body: { kind: 'users', csv: 'x', dryRun: true },
    });
    await queries.csvImport({ kind: 'users', csv: 'x', dryRun: false }, 'commit-key');
    expect(client.api).toHaveBeenCalledWith('/csv-import', {
      method: 'POST', body: { kind: 'users', csv: 'x', dryRun: false }, idempotencyKey: 'commit-key',
    });
    await queries.saveRole({ path: '/roles/reviewer', method: 'PUT', body: { active: true } });
    expect(client.api).toHaveBeenCalledWith('/roles/reviewer', { method: 'PUT', body: { active: true } });
  });

  it('keeps operations bodies exact, including a null transfer target', async () => {
    await queries.trackingTransfer('d1', null);
    expect(client.api).toHaveBeenCalledWith('/tracking/documents/d1/transfer', {
      method: 'POST', body: { userId: null },
    });
    await queries.whatsappSend('0100', 'hi', ['CDV-1']);
    expect(client.api).toHaveBeenCalledWith('/productivity/whatsapp/send', {
      method: 'POST', body: { phone: '0100', message: 'hi', parameters: ['CDV-1'] },
    });
    await queries.monitoringPeople(2026, 'site-1');
    expect(client.api).toHaveBeenCalledWith('/monitoring/people?year=2026', { siteId: 'site-1' });
    await queries.portalPaperPdfBlob('c1', 'uuid/1');
    expect(client.fetchBlobUrl).toHaveBeenCalledWith('/portal/connections/c1/papers/uuid%2F1/pdf');
  });
});
