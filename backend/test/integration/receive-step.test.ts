import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'factorymanager', 'accountsadmin', 'accountant']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function submittedCdv(): Promise<string> {
  const created = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Receive check', amount: '250.00', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Receive check' } },
  });
  expect(created.status).toBe(201);
  const submitted = await h.call('POST', `/documents/${created.body.id}/submit`, { token: tokens.employee!, body: { version: created.body.version } });
  expect(submitted.status).toBe(204);
  return created.body.id as string;
}

async function current(id: string, as: string) {
  return h.call('GET', `/documents/${id}`, { token: tokens[as]! });
}

async function approve(id: string, as: string) {
  const d = await current(id, as);
  return h.call('POST', `/documents/${id}/approve`, { token: tokens[as]!, body: { version: d.body.version } });
}

describe('mark as received only on receive-and-approve steps', () => {
  it('offers no receive action on an approve-only step and the API refuses it', async () => {
    const id = await submittedCdv();
    const stage1 = await current(id, 'deptmanager');
    expect(stage1.body.currentStep).toBe(1);
    expect(stage1.body.actions.approve).toBe(true);
    expect(stage1.body.actions.receive).toBe(false);

    const version = stage1.body.version;
    const refused = await h.call('POST', `/documents/${id}/receive`, { token: tokens.deptmanager!, body: { version } });
    expect(refused.status).toBe(409);

    const after = await current(id, 'deptmanager');
    expect(after.body.version).toBe(version);
    expect(after.body.handover.some((x: { kind: string }) => x.kind === 'receive')).toBe(false);
  });

  it('offers and accepts receive on the receive-and-approve stage, once', async () => {
    const id = await submittedCdv();
    expect((await approve(id, 'deptmanager')).status).toBe(204);
    expect((await approve(id, 'factorymanager')).status).toBe(204);

    const stage3 = await current(id, 'accountsadmin');
    expect(stage3.body.currentStep).toBe(3);
    expect(stage3.body.actions.receive).toBe(true);

    // the wrong person cannot receive, even on the receive stage
    const wrong = await h.call('POST', `/documents/${id}/receive`, { token: tokens.accountant!, body: { version: stage3.body.version } });
    expect(wrong.status).toBeGreaterThanOrEqual(400);

    const received = await h.call('POST', `/documents/${id}/receive`, { token: tokens.accountsadmin!, body: { version: stage3.body.version } });
    expect(received.status).toBe(204);

    const afterReceive = await current(id, 'accountsadmin');
    expect(afterReceive.body.actions.receive).toBe(false);
    expect(afterReceive.body.actions.approve).toBe(true);
    const again = await h.call('POST', `/documents/${id}/receive`, { token: tokens.accountsadmin!, body: { version: afterReceive.body.version } });
    expect(again.status).toBe(409);
  });
});

describe('pending step shows who holds the role', () => {
  it('lists current holders, excludes the creator, and moves on after approval', async () => {
    const id = await submittedCdv();
    const s1 = await current(id, 'deptmanager');
    expect(s1.body.pendingHolders.length).toBe(1);
    expect(s1.body.pendingHolders[0].name).toBeTruthy();
    expect((await approve(id, 'deptmanager')).status).toBe(204);
    const s2 = await current(id, 'employee');
    expect(s2.body.currentStep).toBe(2);
    expect(s2.body.pendingHolders.length).toBeGreaterThan(0);
    expect(s2.body.pendingHolders.some((x: { name: string }) => x.name === s1.body.pendingHolders[0].name)).toBe(false);
    const ids = s2.body.pendingHolders.map((x: { id: string }) => x.id);
    expect(ids).not.toContain(s2.body.creatorId);
  });
});
