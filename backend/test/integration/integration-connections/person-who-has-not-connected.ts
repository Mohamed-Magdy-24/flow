import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

export const connections: Record<string, string> = {};

export const paperId: { value: string } = { value: '' };

export const SECRET = 'eta-account-secret-value';

beforeAll(async () => {
  h.value = await startHarness({ INTEGRATION_SECRET_KEY: 'test-integration-key-0123456789' });
  for (const key of ['cfo', 'gm', 'accountant', 'accountsadmin', 'employee', 'employee2', 'treasuryofficer', 'deptmanager', 'supervisor']) {
    tokens[key] = await h.value.login(key);
  }
  // Two people allowed to connect an account of their own. The right is the installation's existing one:
  // the people who configure integrations, granted here to two accountants so the two-ETA-accounts case is real.
  for (const key of ['accountant', 'accountsadmin']) {
    const granted = await h.value.call('PUT', `/access/users/${h.value.ids[key]}/capabilities`, {
      token: tokens.cfo!,
      body: { overrides: [{ key: 'admin.integrations', effect: 'allow' }] },
    });
    expect(granted.status, `grant for ${key}`).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${granted.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
  }
  // Both accountants call theirs ETA: a code is unique for a person, not for the installation.
  for (const [key, nameEn, nameAr] of [
    ['accountant', 'ETA e-invoice', 'الفاتورة الإلكترونية'],
    ['accountsadmin', 'ETA e-invoice', 'الفاتورة الإلكترونية'],
    ['cfo', 'NAV', 'ناف'],
  ] as const) {
    const created = await h.value.call('POST', '/integrations', { token: tokens[key]!, body: { code: 'ETA', nameEn, nameAr, enabled: true } });
    expect(created.status, `create for ${key}`).toBe(201);
    connections[key] = created.body.id as string;
  }
  // The accountant's connection has an outbound address and a sealed secret, and it is theirs.
  const endpoint = await h.value.call('POST', `/integrations/${connections.accountant}/endpoints`, {
    token: tokens.accountant!,
    body: { direction: 'outbound', url: 'https://eta.example.invalid/invoice', method: 'POST', headers: {}, bodyTemplate: '{"document":"{{document.number}}","summary":"{{document.summary}}"}', timeoutMs: 1000, secret: SECRET },
  });
  expect(endpoint.status).toBe(201);
  const second = await h.value.call('POST', `/integrations/${connections.accountsadmin}/endpoints`, {
    token: tokens.accountsadmin!,
    body: { direction: 'outbound', url: 'https://nav.example.invalid/hook', method: 'POST', headers: {}, bodyTemplate: '{"document":"{{document.id}}"}', timeoutMs: 1000, secret: 'nav-secret' },
  });
  expect(second.status).toBe(201);
  const third = await h.value.call('POST', `/integrations/${connections.cfo}/endpoints`, {
    token: tokens.cfo!,
    body: { direction: 'outbound', url: 'https://nav.example.invalid/cfo-hook', method: 'POST', headers: {}, bodyTemplate: '{"document":"{{document.id}}"}', timeoutMs: 1000 },
  });
  expect(third.status).toBe(201);
  // A paper the ordinary user owns, to send through somebody else's shared connection.
  const paper = await h.value.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.value.sites.F1, summary: 'Courier invoice', amount: '120.00', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'cash', purpose: 'Courier' } },
  });
  expect(paper.status).toBe(201);
  paperId.value = paper.body.id as string;
  // Submitted, so the department manager can see it: a draft is its writer's alone.
  const version = (await h.value.call('GET', `/documents/${paperId.value}`, { token: tokens.employee! })).body.version as number;
  const submitted = await h.value.call('POST', `/documents/${paperId.value}/submit`, { token: tokens.employee!, body: { version } });
  expect(submitted.status).toBe(204);
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

describe('a person who has not connected anything', () => {
  it('may link their own account, and until they do is offered no connection on a paper', async () => {
    const me = await h.value.call('GET', '/me', { token: tokens.employee! });
    // Linking their own external account to a factory they reach is every
    // signed-in account's right (integrations.ownAccount); nothing is usable yet.
    expect(me.body.integrations).toMatchObject({ canConnect: true, usable: 0, sendable: 0 });
    // The installation has a sealing key, so the screen has nothing to warn about.
    expect(me.body.integrations.sealingAvailable).toBe(true);

    const usable = await h.value.call('GET', '/integrations/usable', { token: tokens.employee! });
    expect(usable.status).toBe(200);
    expect(usable.body.items).toEqual([]);

    const list = await h.value.call('GET', '/integrations', { token: tokens.employee! });
    expect(list.body.items).toEqual([]);

    // A company (unbound) connection is still an administrator's alone: the
    // own-account right covers a personal link to a factory they reach.
    const created = await h.value.call('POST', '/integrations', { token: tokens.employee!, body: { code: 'MINE', nameEn: 'Mine', nameAr: 'لي', enabled: true } });
    expect(created.status).toBe(403);
    expect(created.body.error.code).toBe('forbidden');

    // The paper carries no connection to send through, so the screen draws no button.
    const detail = await h.value.call('GET', `/documents/${paperId.value}`, { token: tokens.employee! });
    expect(detail.body.connections).toEqual([]);

    // And reaching for somebody else's connection directly is refused, with a reason.
    const send = await h.value.call('POST', `/documents/${paperId.value}/integrations/${connections.accountant}/send`, { token: tokens.employee! });
    expect(send.status).toBe(403);
    expect(send.body.error.message).toContain('not yours and has not been shared with you');

    // Not shared and not an administrator: the connection is not even named to them.
    const stranger = await h.value.call('GET', `/integrations/${connections.accountant}`, { token: tokens.employee! });
    expect(stranger.status).toBe(404);
  });
});

describe('a person who has connected their own', () => {
  it('sees their own connection, and only their own data behind it', async () => {
    const me = await h.value.call('GET', '/me', { token: tokens.accountant! });
    expect(me.body.integrations.canConnect).toBe(true);
    expect(me.body.integrations.usable).toBe(1);
    expect(me.body.integrations.sendable).toBe(1);

    const list = await h.value.call('GET', '/integrations', { token: tokens.accountant! });
    const own = list.body.items.find((i: { id: string }) => i.id === connections.accountant);
    expect(own.mine).toBe(true);
    expect(own.owner.name).toBe('Amal Accountant');
    // The other accountant's connection is listed as somebody else's, and carries nothing of its contents.
    const other = list.body.items.find((i: { id: string }) => i.id === connections.accountsadmin);
    expect(other.mine).toBe(false);
    expect(other.owner.name).toBe('Adel Accounts Admin');

    const otherDetail = await h.value.call('GET', `/integrations/${connections.accountsadmin}`, { token: tokens.accountant! });
    expect(otherDetail.status).toBe(200);
    expect(otherDetail.body.full).toBe(false);
    expect(otherDetail.body.endpoints).toEqual([]);
    expect(otherDetail.body.tokens).toEqual([]);
    expect(JSON.stringify(otherDetail.body)).not.toContain(SECRET);

    // Changing somebody else's connection is refused, and the reason names the rule.
    const attempt = await h.value.call('POST', `/integrations/${connections.accountsadmin}/endpoints`, {
      token: tokens.accountant!,
      body: { direction: 'outbound', url: 'https://elsewhere.example.invalid/x', method: 'POST', headers: {}, timeoutMs: 1000 },
    });
    expect(attempt.status).toBe(403);
    expect(attempt.body.error.message).toContain('Only the person whose connection this is');

    // A paper of their own is offered their own connection, not anybody else's.
    const paper = await h.value.call('POST', '/documents', {
      token: tokens.accountant!,
      body: { typeCode: 'CDV', siteId: h.value.sites.F1, summary: 'Petty cash', amount: '40.00', currency: 'EGP', payload: { payee: 'Stationery', paymentMethod: 'cash', purpose: 'Pens' } },
    });
    const detail = await h.value.call('GET', `/documents/${paper.body.id}`, { token: tokens.accountant! });
    expect(detail.body.connections.map((c: { id: string }) => c.id)).toEqual([connections.accountant]);
  });
});
