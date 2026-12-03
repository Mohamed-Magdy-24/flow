import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
let docId = '';
let attId = '';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'employee', 'employee2']) tokens[key] = await h.login(key);
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Enforcement test', amount: '90.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } },
  });
  docId = r.body.id;
  attId = (await upload(tokens.employee!, 'a.txt')).body.id;
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function upload(token: string, name: string) {
  const b = '----flowb';
  const payload = [`--${b}`, `Content-Disposition: form-data; name="file"; filename="${name}"`, 'Content-Type: text/plain', '', 'hello', `--${b}--`, ''].join('\r\n');
  const res = await h.app.inject({ method: 'POST', url: `/api/v1/documents/${docId}/attachments`, headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${b}` }, payload });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
}
const download = (token: string) => h.call('GET', `/attachments/${attId}/download`, { token, raw: true });
const setOv = (userKey: string, overrides: unknown[]) => h.call('PUT', `/access/users/${h.ids[userKey]}/capabilities`, { token: tokens.cfo!, body: { overrides } });

describe('enforced capabilities', () => {
  it('files.download: allowed by default, refused by the server once denied, restored when cleared', async () => {
    expect((await download(tokens.employee!)).status).toBe(200);
    expect((await setOv('employee', [{ key: 'files.download', effect: 'deny' }])).status).toBe(204);
    const denied = await download(tokens.employee!);
    expect(denied.status).toBe(403);
    expect((await setOv('employee', [])).status).toBe(204);
    expect((await download(tokens.employee!)).status).toBe(200);
  });

  it('files.upload, documents.exportPdf, chat and DM denies are refused', async () => {
    expect((await setOv('employee', [
      { key: 'files.upload', effect: 'deny' }, { key: 'documents.exportPdf', effect: 'deny' },
      { key: 'communication.chat', effect: 'deny' }, { key: 'communication.dm', effect: 'deny' },
    ])).status).toBe(204);
    expect((await upload(tokens.employee!, 'b.txt')).status).toBe(403);
    expect((await h.call('GET', `/documents/${docId}/pdf`, { token: tokens.employee!, raw: true })).status).toBe(403);
    expect((await h.call('POST', `/documents/${docId}/messages`, { token: tokens.employee!, body: { body: 'hi' } })).status).toBe(403);
    expect((await h.call('POST', '/dm/conversations', { token: tokens.employee!, body: { userId: h.ids.cfo } })).status).toBe(403);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('reports.export: the export flag is refused when denied, plain listing still works', async () => {
    expect((await h.call('GET', '/documents?export=1', { token: tokens.employee! })).status).toBe(200);
    expect((await setOv('employee', [{ key: 'reports.export', effect: 'deny' }])).status).toBe(204);
    expect((await h.call('GET', '/documents?export=1', { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('GET', '/documents', { token: tokens.employee! })).status).toBe(200);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('visibility.otherFactories: an allow lets a factory-bound account see the other factory', async () => {
    const before = await h.call('GET', '/sites', { token: tokens.employee! });
    expect(before.body.items.length).toBe(1);
    expect((await setOv('employee', [{ key: 'visibility.otherFactories', effect: 'allow' }])).status).toBe(204);
    const after = await h.call('GET', '/sites', { token: tokens.employee! });
    expect(after.body.items.length).toBeGreaterThan(1);
    expect((await setOv('employee', [])).status).toBe(204);
  });
});
