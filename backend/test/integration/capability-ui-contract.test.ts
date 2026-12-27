import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CAPABILITIES } from '../../src/domain/capabilities.js';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'deptmanager']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

// Maker-checker: an expanding override waits (202); the GM checks the CFO's.
const setOv = async (userKey: string, overrides: unknown[]) => {
  const r = await h.call('PUT', `/access/users/${h.ids[userKey]}/capabilities`, { token: tokens.cfo!, body: { overrides } });
  if (r.status !== 202) return r;
  const approved = await h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
  return { ...r, status: approved.status === 200 ? 204 : approved.status };
};

async function submittedDoc(): Promise<string> {
  const r = await h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'UI contract', amount: '20.00', currency: 'EGP', payload: { payee: 'Y', paymentMethod: 'cash', purpose: 'Test' } } });
  const id = r.body.id as string;
  const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
  expect((await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } })).status).toBe(204);
  return id;
}

describe('what the UI is told matches what the server enforces', () => {
  it('/me carries a yes or no for every catalog entry, and a deny turns it off', async () => {
    const me = await h.call('GET', '/me', { token: tokens.employee! });
    for (const c of CAPABILITIES) expect(typeof me.body.effective[c.key], c.key).toBe('boolean');
    expect(me.body.effective['communication.dm']).toBe(true);
    expect((await setOv('employee', [{ key: 'communication.dm', effect: 'deny' }, { key: 'documents.create', effect: 'deny' }])).status).toBe(204);
    const denied = await h.call('GET', '/me', { token: tokens.employee! });
    expect(denied.body.effective['communication.dm']).toBe(false);
    expect(denied.body.effective['documents.create']).toBe(false);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('a denied account is not offered PDF export or chat on a document', async () => {
    const id = await submittedDoc();
    const before = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(before.body.actions.exportPdf).toBe(true);
    expect(before.body.actions.chat).toBe(true);
    expect((await setOv('employee', [{ key: 'documents.exportPdf', effect: 'deny' }, { key: 'communication.chat', effect: 'deny' }])).status).toBe(204);
    const after = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(after.status).toBe(200);
    expect(after.body.actions.exportPdf).toBe(false);
    expect(after.body.actions.chat).toBe(false);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('a denied approver still sees the document but is not offered approve or return', async () => {
    const id = await submittedDoc();
    const on = await h.call('GET', `/documents/${id}`, { token: tokens.deptmanager! });
    expect(on.body.actions.approve).toBe(true);
    expect(on.body.actions.return).toBe(true);
    expect((await setOv('deptmanager', [{ key: 'documents.approve', effect: 'deny' }])).status).toBe(204);
    const off = await h.call('GET', `/documents/${id}`, { token: tokens.deptmanager! });
    expect(off.status).toBe(200);
    expect(off.body.actions.approve).toBe(false);
    expect(off.body.actions.return).toBe(false);
    expect((await setOv('deptmanager', [])).status).toBe(204);
  });
});
