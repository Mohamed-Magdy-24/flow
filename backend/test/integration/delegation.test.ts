import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager', 'factorymanager', 'cfo', 'accountant', 'treasuryofficer', 'supervisor']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const day = 24 * 3600 * 1000;

async function submittedPcv(): Promise<string> {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'PCV', siteId: h.sites.F1, summary: 'Delegation test', amount: '500', currency: 'EGP', payload: { payee: 'Vendor', purpose: 'Supplies' } },
  });
  const { id } = r.body as { id: string };
  const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
  await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } });
  return id;
}

describe('absent-manager delegation (spec 4.6)', () => {
  it('delegate sees and approves the delegator\'s items on behalf of, with both names recorded', async () => {
    const id = await submittedPcv();
    const create = await h.call('POST', '/delegations', {
      token: tokens.deptmanager!,
      body: { delegateId: h.ids.accountant, startsAt: new Date(Date.now() - 60000).toISOString(), endsAt: new Date(Date.now() + day).toISOString() },
    });
    expect(create.status).toBe(201);

    // delegate notified
    const notes = await h.call('GET', '/notifications?page=1&page_size=5', { token: tokens.accountant! });
    expect((notes.body as { items: { event: string }[] }).items.map((n) => n.event)).toContain('delegation_started');

    // item appears in the delegate's inbox marked on behalf
    const inbox = await h.call('GET', '/inbox?page=1&page_size=20', { token: tokens.accountant! });
    const item = (inbox.body as { items: { id: string; onBehalf: boolean }[] }).items.find((x) => x.id === id);
    expect(item).toBeDefined();
    expect(item!.onBehalf).toBe(true);

    // detail offers approve with the delegator's name
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.accountant! });
    expect(detail.body.actions.approve).toBe(true);
    expect(detail.body.onBehalfOfName).toBeTruthy();

    const approve = await h.call('POST', `/documents/${id}/approve`, { token: tokens.accountant!, body: { version: detail.body.version } });
    expect(approve.status).toBe(204);

    const after = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
    const step1 = (after.body.steps as { step_no: number; assignee_name: string; on_behalf_name: string | null }[]).find((s) => s.step_no === 1)!;
    expect(step1.assignee_name).toBe('Amal Accountant');
    expect(step1.on_behalf_name).toBe('Dina Department Manager');
    const hand = (after.body.handover as { kind: string; reason: string | null }[]).find((x) => x.kind === 'approve')!;
    expect(hand.reason).toContain('on behalf of');
  });

  it('an expired delegation grants nothing', async () => {
    const id = await submittedPcv();
    const create = await h.call('POST', '/delegations', {
      token: tokens.deptmanager!,
      body: { delegateId: h.ids.treasuryofficer, startsAt: new Date(Date.now() - day).toISOString(), endsAt: new Date(Date.now() - 60000).toISOString() },
    });
    expect(create.status).toBe(201);
    const inbox = await h.call('GET', '/inbox?page=1&page_size=20', { token: tokens.treasuryofficer! });
    expect((inbox.body as { items: { id: string }[] }).items.some((x) => x.id === id)).toBe(false);
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.deptmanager! });
    const denied = await h.call('POST', `/documents/${id}/approve`, { token: tokens.treasuryofficer!, body: { version: detail.body.version } });
    expect(denied.status).toBe(403);
  });

  it('only Accounts Admin/CFO can delegate for someone else; delegator can delete', async () => {
    const asOther = await h.call('POST', '/delegations', {
      token: tokens.deptmanager!,
      body: { delegatorId: h.ids.factorymanager, delegateId: h.ids.accountant, startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + day).toISOString() },
    });
    expect(asOther.status).toBe(403);

    const asCfo = await h.call('POST', '/delegations', {
      token: tokens.cfo!,
      body: { delegatorId: h.ids.factorymanager, delegateId: h.ids.accountant, startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + day).toISOString() },
    });
    expect(asCfo.status).toBe(201);

    const mine = await h.call('POST', '/delegations', {
      token: tokens.deptmanager!,
      body: { delegateId: h.ids.accountant, startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + day).toISOString() },
    });
    const delId = (mine.body as { id: string }).id;
    expect((await h.call('DELETE', `/delegations/${delId}`, { token: tokens.accountant! })).status).toBe(403);
    expect((await h.call('DELETE', `/delegations/${delId}`, { token: tokens.deptmanager! })).status).toBe(204);
  });
});

describe('pending names include active delegates', () => {
  it('lists the delegate with the delegator they cover', async () => {
    const id = await submittedPcv();
    const before = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
    expect(before.body.pendingHolders.some((x: { id: string }) => x.id === h.ids.supervisor)).toBe(false);
    const create = await h.call('POST', '/delegations', {
      token: tokens.factorymanager!,
      body: { delegateId: h.ids.supervisor, startsAt: new Date(Date.now() - 60000).toISOString(), endsAt: new Date(Date.now() + day).toISOString() },
    });
    expect(create.status).toBe(201);
    const dm = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
    // step 1 is the department manager; the factory-manager delegation does not apply yet
    expect(dm.body.pendingHolders.some((x: { id: string }) => x.id === h.ids.supervisor)).toBe(false);
    const d1 = await h.call('POST', '/delegations', {
      token: tokens.deptmanager!,
      body: { delegateId: h.ids.supervisor, startsAt: new Date(Date.now() - 60000).toISOString(), endsAt: new Date(Date.now() + day).toISOString() },
    });
    expect(d1.status).toBe(201);
    const after = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
    const entry = after.body.pendingHolders.find((x: { id: string }) => x.id === h.ids.supervisor);
    expect(entry).toBeDefined();
    expect(entry.onBehalfOfName).toBe('Dina Department Manager');
  });
});

describe('delegation never crosses a factory', () => {
  it('rejects a delegate from another factory and allows one from the same factory', async () => {
    const win = { startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + day).toISOString() };
    const cross = await h.call('POST', '/delegations', { token: tokens.deptmanager!, body: { delegateId: h.ids.employee2, ...win } });
    expect(cross.status).toBe(403);
    const crossByCfo = await h.call('POST', '/delegations', { token: tokens.cfo!, body: { delegatorId: h.ids.deptmanager, delegateId: h.ids.employee2, ...win } });
    expect(crossByCfo.status).toBe(403);
    const same = await h.call('POST', '/delegations', { token: tokens.deptmanager!, body: { delegateId: h.ids.factorymanager, ...win } });
    expect(same.status).toBe(201);
  });
});
