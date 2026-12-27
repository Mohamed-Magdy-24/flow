import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'finance', 'employee', 'employee2']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const ask = (token: string, body: unknown) => h.call('POST', '/access-requests', { token, body });
const mine = (token: string) => h.call('GET', '/access-requests/mine', { token });
const inbox = (token: string) => h.call('GET', '/access-requests', { token });

describe('access requests', () => {
  it('a user asks for roles, factories, types and capabilities; one pending request at a time; cancel frees the slot', async () => {
    const opts = await h.call('GET', '/access-requests/options', { token: tokens.employee! });
    expect(opts.status).toBe(200);
    expect(opts.body.roles).not.toContain('cfo');
    expect(opts.body.roles).not.toContain('gm');
    expect(opts.body.capabilities.every((c: { key: string }) => typeof c.key === 'string')).toBe(true);

    expect((await ask(tokens.employee!, { reason: 'Need more', roleCodes: [], typeCodes: [], siteIds: [], capabilityKeys: [] })).status).toBe(422);
    expect((await ask(tokens.employee!, { reason: 'x'.repeat(501), typeCodes: ['CDV'] })).status).toBe(422);
    expect((await ask(tokens.employee!, { reason: 'I want top roles', roleCodes: ['cfo'] })).status).toBe(422);
    expect((await ask(tokens.employee!, { reason: 'Nope', capabilityKeys: ['nope'] })).status).toBe(422);

    const created = await ask(tokens.employee!, { reason: 'I approve workshop vouchers', roleCodes: ['treasury_officer'], typeCodes: ['CDV'], capabilityKeys: ['reports.dashboards'] });
    expect(created.status).toBe(201);
    expect((await ask(tokens.employee!, { reason: 'Again please', typeCodes: ['PR'] })).status).toBe(409);

    const m = await mine(tokens.employee!);
    expect(m.body.items[0].status).toBe('pending');
    expect(m.body.items[0].roleCodes).toEqual(['treasury_officer']);
    expect((await h.call('POST', `/access-requests/${created.body.id}/cancel`, { token: tokens.employee! })).status).toBe(204);
    expect((await mine(tokens.employee!)).body.items[0].status).toBe('cancelled');
    expect((await ask(tokens.employee!, { reason: 'I approve workshop vouchers', roleCodes: ['treasury_officer'], typeCodes: ['CDV'], capabilityKeys: ['reports.dashboards'] })).status).toBe(201);
  });

  it('approvers are notified and see the request with the requester profile; ordinary users cannot open the inbox', async () => {
    expect((await inbox(tokens.employee!)).status).toBe(403);
    const f = await inbox(tokens.finance!);
    expect(f.status).toBe(200);
    const row = f.body.items.find((x: { status: string }) => x.status === 'pending');
    expect(row.requester.fullName).toBe('Hana Employee');
    expect(row.requester.publicId).toMatch(/^FL-/);
    expect(row.requester.roleCodes).toEqual(['standard_user']);
    expect(row.requester.departmentNameEn).toBeTruthy();
    expect(row.reason).toBe('I approve workshop vouchers');
    expect(f.body.pending).toBeGreaterThanOrEqual(1);
    const notes = await h.call('GET', '/notifications', { token: tokens.finance! });
    expect(notes.body.items.some((n: { event: string }) => n.event === 'access_request_submitted')).toBe(true);
  });

  it('a scoped approver sees only their factory and cannot answer a request from another one', async () => {
    // Give the F2 employee admin.access: they belong to F2 only, so factory isolation scopes them to F2 requests.
    const grant = await h.call('PUT', `/access/users/${h.ids.employee2}/capabilities`, { token: tokens.cfo!, body: { overrides: [{ key: 'admin.access', effect: 'allow' }] } });
    expect(grant.status).toBe(202);
    expect((await h.call('POST', `/privilege-changes/${grant.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    const t2 = await h.login('employee2');
    const f2 = await inbox(t2);
    expect(f2.status).toBe(200);
    expect(f2.body.items.every((x: { requester: { fullName: string } }) => x.requester.fullName !== 'Hana Employee')).toBe(true);
    const all = await inbox(tokens.cfo!);
    const pending = all.body.items.find((x: { status: string; requester: { fullName: string } }) => x.status === 'pending' && x.requester.fullName === 'Hana Employee');
    expect((await h.call('POST', `/access-requests/${pending.id}/approve`, { token: t2, body: {} })).status).toBe(404);
    expect((await h.call('POST', `/access-requests/${pending.id}/reject`, { token: t2, body: {} })).status).toBe(404);
  });

  it('the finance manager cannot grant roles or capabilities, but can approve the types and factories part', async () => {
    const all = await inbox(tokens.finance!);
    const pending = all.body.items.find((x: { status: string }) => x.status === 'pending');
    // As asked includes a role and a capability: a top approver is needed.
    expect((await h.call('POST', `/access-requests/${pending.id}/approve`, { token: tokens.finance!, body: {} })).status).toBe(403);
    // Editing the grant to keep the current roles and drop capabilities works: types and factories only.
    expect((await h.call('POST', `/access-requests/${pending.id}/approve`, { token: tokens.finance!, body: { roleCodes: ['standard_user'], capabilityKeys: [], note: 'Types only for now' } })).status).toBe(204);
    const me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.roles).not.toContain('treasury_officer');
    expect(me.body.typeCodes).toContain('CDV');
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.employee! })).status).toBe(403);
    const m = await mine(tokens.employee!);
    expect(m.body.items[0].granted.roleCodes ?? []).toEqual([]);
  });

  it('approve as asked grants everything at once and it works immediately', async () => {
    const created = await ask(tokens.employee!, { reason: 'Still need the approval role', roleCodes: ['treasury_officer'], capabilityKeys: ['reports.dashboards'] });
    expect(created.status).toBe(201);
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('POST', `/access-requests/${created.body.id}/approve`, { token: tokens.cfo!, body: {} })).status).toBe(204);
    // Same token, no re-login: the grant is live.
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.employee! })).status).toBe(200);
    const me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.roles).toContain('treasury_officer');
    const m = await mine(tokens.employee!);
    expect(m.body.items[0].status).toBe('approved');
    expect(m.body.items[0].granted.roleCodes).toContain('treasury_officer');
    const notes = await h.call('GET', '/notifications', { token: tokens.employee! });
    expect(notes.body.items.some((n: { event: string }) => n.event === 'access_request_approved')).toBe(true);
    // Decided requests cannot be answered twice.
    expect((await h.call('POST', `/access-requests/${created.body.id}/approve`, { token: tokens.cfo!, body: {} })).status).toBe(409);
    expect((await h.call('POST', `/access-requests/${created.body.id}/reject`, { token: tokens.gm!, body: {} })).status).toBe(409);
  });

  it('an approver can grant part of a new request and reject another with a note', async () => {
    const created = await ask(tokens.employee!, { reason: 'Round two', roleCodes: ['accountant'], typeCodes: ['PR'], siteIds: [h.sites.F2] });
    expect(created.status).toBe(201);
    // An edit may not exceed the rules: no cfo, no factory outside the approver's reach.
    expect((await h.call('POST', `/access-requests/${created.body.id}/approve`, { token: tokens.cfo!, body: { roleCodes: ['cfo'] } })).status).toBe(422);
    expect((await h.call('POST', `/access-requests/${created.body.id}/approve`, { token: tokens.gm!, body: { roleCodes: ['standard_user'], typeCodes: ['PR'], siteIds: [h.sites.F1], capabilityKeys: [] } })).status).toBe(204);
    let me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.roles).not.toContain('accountant');
    expect((me.body.sites as { id: string }[]).map((s) => s.id)).toContain(h.sites.F1);
    expect((me.body.sites as { id: string }[]).map((s) => s.id)).not.toContain(h.sites.F2);

    const created2 = await ask(tokens.employee!, { reason: 'Try purchasing too', roleCodes: ['purchasing_officer'] });
    expect((await h.call('POST', `/access-requests/${created2.body.id}/reject`, { token: tokens.cfo!, body: { note: 'Not this quarter' } })).status).toBe(204);
    const m = await mine(tokens.employee!);
    expect(m.body.items[0].status).toBe('rejected');
    expect(m.body.items[0].decisionNote).toBe('Not this quarter');
    me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.roles).not.toContain('purchasing_officer');
    const notes = await h.call('GET', '/notifications', { token: tokens.employee! });
    expect(notes.body.items.some((n: { event: string; payload: { note?: string } }) => n.event === 'access_request_rejected' && n.payload.note === 'Not this quarter')).toBe(true);
  });

  it('every step lands in the audit log', async () => {
    const log = await h.call('GET', '/audit-log', { token: tokens.cfo! });
    expect(log.status).toBe(200);
    const actions = (log.body.items as { entity: string; action: string }[]).filter((x) => x.entity === 'access_request').map((x) => x.action);
    for (const a of ['create', 'approve', 'reject', 'cancel']) expect(actions).toContain(a);
  });
});
