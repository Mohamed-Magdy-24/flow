import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A paper returned to the Accounts Admin is not waiting on an approval step, it is waiting on a person.
 * It has to reach that person through the surfaces they actually open: their queue and the documents list.
 */
let h: Harness;
const tokens: Record<string, string> = {};
let docId = '';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'accountsadmin', 'gm']) tokens[key] = await h.login(key);
  const created = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Returned to the accounts admin', amount: '310.00', currency: 'EGP', payload: { payee: 'Delta', paymentMethod: 'cash', purpose: 'Relay test' } },
  });
  docId = (created.body as { id: string }).id;
  const d = await h.call('GET', `/documents/${docId}`, { token: tokens.employee! });
  await h.call('POST', `/documents/${docId}/submit`, { token: tokens.employee!, body: { version: d.body.version } });
  const atStep = await h.call('GET', `/documents/${docId}`, { token: tokens.deptmanager! });
  const sent = await h.call('POST', `/documents/${docId}/return`, {
    token: tokens.deptmanager!,
    body: { version: atStep.body.version, comment: 'Needs the accounts admin to relay this', to: 'accounts_admin' },
  });
  expect(sent.status).toBe(204);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('a paper returned to the accounts admin', () => {
  it('is waiting for them, not on an approval step', async () => {
    const d = await h.call('GET', `/documents/${docId}`, { token: tokens.accountsadmin! });
    expect(d.status).toBe(200);
    expect((d.body as { status: string }).status).toBe('RETURNED_TO_ADMIN');
  }, 30_000);

  it('appears in the accounts admin queue', async () => {
    const inbox = await h.call('GET', '/inbox', { token: tokens.accountsadmin! });
    expect(inbox.status).toBe(200);
    const ids = ((inbox.body as { items: { id: string }[] }).items ?? []).map((x) => x.id);
    expect(ids).toContain(docId);
  }, 30_000);

  it('appears in the documents list filtered to that status', async () => {
    const list = await h.call('GET', '/documents?status=RETURNED_TO_ADMIN&scope=visible', { token: tokens.accountsadmin! });
    expect(list.status).toBe(200);
    const ids = ((list.body as { items: { id: string }[] }).items ?? []).map((x) => x.id);
    expect(ids).toContain(docId);
  }, 30_000);

  it('is not in the queue of an accounts admin of nothing to do with it', async () => {
    const inbox = await h.call('GET', '/inbox', { token: tokens.employee! });
    const ids = ((inbox.body as { items: { id: string }[] }).items ?? []).map((x) => x.id);
    expect(ids).not.toContain(docId);
  }, 30_000);
});
