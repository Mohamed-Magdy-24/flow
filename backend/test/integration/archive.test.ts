import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
let itemF1 = '';
let itemF2 = '';
let fileId = '';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'accountsadmin', 'accountant', 'employee', 'factorymanager']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const create = (token: string, siteId: string, title: string, extra: Record<string, unknown> = {}) =>
  h.call('POST', '/archive/items', { token, body: { siteId, typeCode: 'CDV', title, referenceNo: 'OLD-1', docDate: '2019-03-14', notes: 'legacy scan', ...extra } });

const uploadTo = async (itemId: string, token: string, name: string, content = 'legacy file body') => {
  const b = '----flowb';
  const payload = [`--${b}`, `Content-Disposition: form-data; name="file"; filename="${name}"`, 'Content-Type: text/plain', '', content, `--${b}--`, ''].join('\r\n');
  const res = await h.app.inject({ method: 'POST', url: `/api/v1/archive/items/${itemId}/files`, headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${b}` }, payload });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
};

const setOv = async (userKey: string, overrides: unknown[]) => {
  const r = await h.call('PUT', `/access/users/${h.ids[userKey]}/capabilities`, { token: tokens.cfo!, body: { overrides } });
  if (r.status !== 202) return r;
  const approved = await h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
  return { ...r, status: approved.status === 200 ? 204 : approved.status };
};

describe('archive', () => {
  it('create, upload, search with filters, detail and download work for an uploader role', async () => {
    const r1 = await create(tokens.accountsadmin!, h.sites.F1, 'March 2019 cash disbursement');
    expect(r1.status).toBe(201);
    itemF1 = r1.body.id;
    expect(r1.body.siteCode).toBe('BNF');
    const r2 = await create(tokens.accountsadmin!, h.sites.F2, 'February 2019 petty cash', { referenceNo: 'OLD-2', docDate: '2019-02-10', typeCode: 'PCV' });
    expect(r2.status).toBe(201);
    itemF2 = r2.body.id;

    const up = await uploadTo(itemF1, tokens.accountsadmin!, 'march-2019.pdf');
    expect(up.status).toBe(201);
    fileId = up.body.id;
    expect(up.body.sha256).toMatch(/^[0-9a-f]{64}$/);

    const all = await h.call('GET', '/archive/items', { token: tokens.accountant! });
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(2);
    expect(all.body.items[0].fileCount).toBe(1);

    const byText = await h.call('GET', '/archive/items?q=march-2019.pdf', { token: tokens.accountant! });
    expect(byText.body.total).toBe(1);
    expect(byText.body.items[0].id).toBe(itemF1);
    const byDate = await h.call('GET', '/archive/items?year=2019&month=2', { token: tokens.accountant! });
    expect(byDate.body.total).toBe(1);
    expect(byDate.body.items[0].id).toBe(itemF2);
    const byDay = await h.call('GET', '/archive/items?year=2019&month=3&day=14', { token: tokens.accountant! });
    expect(byDay.body.total).toBe(1);
    const byType = await h.call('GET', '/archive/items?type=pcv', { token: tokens.accountant! });
    expect(byType.body.total).toBe(1);
    expect(byType.body.items[0].id).toBe(itemF2);
    const bySite = await h.call('GET', `/archive/items?site_id=${h.sites.F2}`, { token: tokens.accountant! });
    expect(bySite.body.total).toBe(1);

    const detail = await h.call('GET', `/archive/items/${itemF1}`, { token: tokens.accountant! });
    expect(detail.status).toBe(200);
    expect(detail.body.files).toHaveLength(1);
    expect(detail.body.files[0].fileName).toBe('march-2019.pdf');

    const dl = await h.call('GET', `/archive/files/${fileId}/download`, { token: tokens.accountant!, raw: true });
    expect(dl.status).toBe(200);
    expect(String(dl.body)).toBe('legacy file body');
  });

  it('a standard user has no archive: list is empty, create and download are refused', async () => {
    const list = await h.call('GET', '/archive/items', { token: tokens.employee! });
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(0);
    expect((await create(tokens.employee!, h.sites.F1, 'nope')).status).toBe(403);
    expect((await uploadTo(itemF1, tokens.employee!, 'x.txt')).status).toBe(403);
    expect((await h.call('GET', `/archive/items/${itemF1}`, { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('GET', `/archive/files/${fileId}/download`, { token: tokens.employee!, raw: true })).status).toBe(403);
    expect((await h.call('DELETE', `/archive/items/${itemF1}`, { token: tokens.employee! })).status).toBe(403);
  });

  it('a factory-scoped view allow sees that factory only', async () => {
    // factorymanager is F1-only and has no archive capability by default.
    expect((await h.call('GET', '/archive/items', { token: tokens.factorymanager! })).body.total).toBe(0);
    expect((await setOv('factorymanager', [{ key: 'archive.view', effect: 'allow', siteId: h.sites.F1 }])).status).toBe(204);
    const list = await h.call('GET', '/archive/items', { token: tokens.factorymanager! });
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].id).toBe(itemF1);
    expect((await h.call('GET', `/archive/items/${itemF2}`, { token: tokens.factorymanager! })).status).toBe(403);
    expect((await setOv('factorymanager', [])).status).toBe(204);
  });

  it('a deny override removes access the role grants', async () => {
    expect((await setOv('accountant', [{ key: 'archive.view', effect: 'deny' }])).status).toBe(204);
    expect((await h.call('GET', '/archive/items', { token: tokens.accountant! })).body.total).toBe(0);
    expect((await h.call('GET', `/archive/items/${itemF1}`, { token: tokens.accountant! })).status).toBe(403);
    expect((await setOv('accountant', [])).status).toBe(204);
    expect((await h.call('GET', '/archive/items', { token: tokens.accountant! })).body.total).toBe(2);
  });

  it('the same file content is refused as a duplicate with 409', async () => {
    const dupe = await uploadTo(itemF2, tokens.accountsadmin!, 'other-name.pdf');
    expect(dupe.status).toBe(409);
    expect(dupe.body.error.message).toContain(itemF1);
  });

  it('delete is CFO/GM only and removes the record from search', async () => {
    expect((await h.call('DELETE', `/archive/items/${itemF2}`, { token: tokens.accountsadmin! })).status).toBe(403);
    expect((await h.call('DELETE', `/archive/items/${itemF2}`, { token: tokens.cfo! })).status).toBe(204);
    expect((await h.call('GET', '/archive/items', { token: tokens.cfo! })).body.total).toBe(1);
    expect((await h.call('GET', `/archive/items/${itemF2}`, { token: tokens.cfo! })).status).toBe(404);
  });

  it('create, upload and delete are audited', async () => {
    const log = await h.call('GET', '/audit-log', { token: tokens.cfo! });
    expect(log.status).toBe(200);
    const actions = (log.body.items as { entity: string; action: string }[]).filter((x) => x.entity === 'archive_item').map((x) => x.action);
    expect(actions).toContain('create');
    expect(actions).toContain('upload');
    expect(actions).toContain('delete');
  });

  it('a rejected duplicate upload leaves no file on disk', async () => {
    const r = await create(tokens.accountsadmin!, h.sites.F1, 'Duplicate upload cleanup check');
    expect(r.status).toBe(201);
    const first = await uploadTo(r.body.id, tokens.accountsadmin!, 'dupe-check.txt', 'unique dupe-check body 4b8e');
    expect(first.status).toBe(201);
    const second = await uploadTo(r.body.id, tokens.accountsadmin!, 'dupe-check-copy.txt', 'unique dupe-check body 4b8e');
    expect(second.status).toBe(409);
    const dir = path.join(process.env.FLOW_TEST_ATTACHMENTS_DIR ?? '/tmp/flow-test-attachments', 'archive', r.body.id);
    expect(await readdir(dir)).toHaveLength(1);
  });
});
