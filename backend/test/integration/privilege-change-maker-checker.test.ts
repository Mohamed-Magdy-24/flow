import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
let cfo = '';
let gm = '';
let finance = '';
let employee = '';

beforeAll(async () => {
  h = await startHarness();
  cfo = await h.login('cfo');
  gm = await h.login('gm');
  finance = await h.login('finance');
  employee = await h.login('employee');
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const ruleIds = async (token: string): Promise<string[]> => {
  const r = await h.call('GET', '/rules', { token });
  return r.body.rules.map((x: { id: string }) => x.id);
};
const approveChange = (token: string, id: string) => h.call('POST', `/privilege-changes/${id}/approve`, { token, body: {} });
const getChange = (token: string, id: string) => h.call('GET', `/privilege-changes/${id}`, { token });

describe('maker-checker on rules', () => {
  it('a restrictive rule lands at once; deleting it (an expansion) waits for a checker', async () => {
    const created = await h.call('POST', '/rules', {
      token: cfo,
      body: { subject: { kind: 'everyone' }, action: 'documents.viewAmount', resource: { kind: 'global' }, effect: 'deny', hardDeny: true },
    });
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('applied');

    const removed = await h.call('DELETE', `/rules/${created.body.id}`, { token: gm });
    expect(removed.status).toBe(202);
    expect(removed.body.status).toBe('pending');
    // Nothing applied yet, and the maker cannot check their own proposal.
    expect(await ruleIds(cfo)).toContain(created.body.id);
    expect((await approveChange(gm, removed.body.privilegeChangeRequestId)).status).toBe(403);
    // An ordinary account cannot see or decide it.
    expect((await getChange(employee, removed.body.privilegeChangeRequestId)).status).toBe(404);
    expect((await approveChange(employee, removed.body.privilegeChangeRequestId)).status).toBe(403);

    const approved = await approveChange(cfo, removed.body.privilegeChangeRequestId);
    expect(approved.status).toBe(200);
    expect(approved.body.status).toBe('approved');
    expect(approved.body.makerId).toBe(h.ids.gm);
    expect(approved.body.checkerId).toBe(h.ids.cfo);
    expect(await ruleIds(cfo)).not.toContain(created.body.id);
    // Decided proposals cannot be decided again.
    expect((await approveChange(cfo, removed.body.privilegeChangeRequestId)).status).toBe(409);
  });

  it('an allow rule waits, is notified to checkers, and only applies on approval', async () => {
    const why = async () => (await h.call('GET', `/rules/why?userId=${h.ids.employee}&action=documents.pay`, { token: cfo })).body.rows[0];
    expect((await why()).allowed).toBe(false);
    const created = await h.call('POST', '/rules', {
      token: cfo,
      body: { subject: { kind: 'person', userId: h.ids.employee }, action: 'documents.pay', resource: { kind: 'global' }, effect: 'allow' },
    });
    expect(created.status).toBe(202);
    expect(created.body.classification).toBe('expansion');
    expect(Array.isArray(created.body.diff)).toBe(true);
    expect(created.body.diff.length).toBeGreaterThan(0);
    expect((await why()).allowed).toBe(false);

    const notes = await h.call('GET', '/notifications', { token: gm });
    expect(notes.body.items.some((n: { event: string }) => n.event === 'privilege_change_submitted')).toBe(true);
    const inbox = await h.call('GET', '/privilege-changes?status=pending', { token: gm });
    const queued = inbox.body.items.find((x: { id: string }) => x.id === created.body.privilegeChangeRequestId);
    expect(queued).toBeTruthy();
    // The stored payload/base never cross the wire; the diff is the judged view.
    expect(queued).not.toHaveProperty('payload');
    expect(queued).not.toHaveProperty('baseSnapshot');
    expect(queued).not.toHaveProperty('baseHash');
    expect(queued).not.toHaveProperty('subject');
    const mine = await h.call('GET', '/privilege-changes?mine=true', { token: employee });
    expect(mine.body.items).toEqual([]);

    const approved = await approveChange(gm, created.body.privilegeChangeRequestId);
    expect(approved.status).toBe(200);
    expect(approved.body.result.code).toContain('manual:documents.pay');
    expect((await why()).allowed).toBe(true);

    // Deleting the allow is restrictive again: immediate, no checker.
    const ruleId = approved.body.result.id as string;
    expect((await h.call('DELETE', `/rules/${ruleId}`, { token: cfo })).status).toBe(204);
    expect((await why()).allowed).toBe(false);

    const audit = await h.pool.query(
      `SELECT action FROM audit_log WHERE entity = 'privilege_change_request' AND entity_id = $1 ORDER BY seq`,
      [created.body.privilegeChangeRequestId],
    );
    expect(audit.rows.map((r: { action: string }) => r.action)).toEqual(['propose', 'approved']);
  });

  it('self-benefit is flagged; a beneficiary cannot check; the maker can cancel', async () => {
    const self = await h.call('POST', '/rules', {
      token: cfo,
      body: { subject: { kind: 'person', userId: h.ids.cfo }, action: 'documents.pay', resource: { kind: 'global' }, effect: 'allow' },
    });
    expect(self.status).toBe(202);
    expect(self.body.selfBenefit).toBe(true);
    expect((await approveChange(gm, self.body.privilegeChangeRequestId)).status).toBe(200);

    // The administrator tier holds every catalogue capability by default, so the widening here is an
    // action the catalogue does not own: a rule the GM gains from, which the GM may not then check.
    const forGm = await h.call('POST', '/rules', {
      token: cfo,
      body: { subject: { kind: 'role', roleCode: 'gm' }, action: 'documents.viewAmount', resource: { kind: 'global' }, effect: 'allow' },
    });
    expect(forGm.status).toBe(202);
    // GM gains from it, so GM cannot be its checker; CFO made it. It can only be cancelled.
    expect((await approveChange(gm, forGm.body.privilegeChangeRequestId)).status).toBe(403);
    const cancelled = await h.call('POST', `/privilege-changes/${forGm.body.privilegeChangeRequestId}/cancel`, { token: cfo, body: {} });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('cancelled');
  });

  it('a rejected proposal applies nothing', async () => {
    const created = await h.call('POST', '/rules', {
      token: cfo,
      body: { subject: { kind: 'person', userId: h.ids.employee }, action: 'documents.purchase', resource: { kind: 'global' }, effect: 'allow' },
    });
    expect(created.status).toBe(202);
    const rejected = await h.call('POST', `/privilege-changes/${created.body.privilegeChangeRequestId}/reject`, {
      token: gm, body: { note: 'Not this quarter' },
    });
    expect(rejected.status).toBe(200);
    expect(rejected.body.status).toBe('rejected');
    const why = await h.call('GET', `/rules/why?userId=${h.ids.employee}&action=documents.purchase`, { token: cfo });
    expect(why.body.rows[0].allowed).toBe(false);
  });

  it('a proposal whose base moved conflicts instead of landing', async () => {
    const created = await h.call('POST', '/rules', {
      token: cfo,
      body: { subject: { kind: 'person', userId: h.ids.employee }, action: 'documents.cancel', resource: { kind: 'global' }, effect: 'deny', hardDeny: false },
    });
    expect(created.status).toBe(201);
    const denyBody = { subject: { kind: 'person', userId: h.ids.employee }, action: 'documents.cancel', resource: { kind: 'global' }, effect: 'deny', hardDeny: false };
    // CFO proposes flipping the deny to an allow: expansion, pending.
    const flip = await h.call('PATCH', `/rules/${created.body.id}`, { token: cfo, body: { ...denyBody, effect: 'allow' } });
    expect(flip.status).toBe(202);
    // A second pending proposal on the same rule is refused.
    const rival = await h.call('PATCH', `/rules/${created.body.id}`, { token: gm, body: { ...denyBody, effect: 'allow' } });
    expect(rival.status).toBe(409);
    // A restrictive edit still lands at once — and moves the proposal's base.
    expect((await h.call('PATCH', `/rules/${created.body.id}`, { token: gm, body: { ...denyBody, priority: -5 } })).status).toBe(204);
    const approved = await approveChange(gm, flip.body.privilegeChangeRequestId);
    expect(approved.status).toBe(409);
    const row = await getChange(gm, flip.body.privilegeChangeRequestId);
    expect(row.body.status).toBe('conflict');
    // The rule is still the (strengthened) deny.
    const rules = await h.call('GET', '/rules', { token: cfo });
    const rule = rules.body.rules.find((x: { id: string }) => x.id === created.body.id);
    expect(rule.effect).toBe('deny');
    expect(rule.priority).toBe(-5);
  });
});

describe('maker-checker on access requests', () => {
  it('nobody approves or rejects their own request', async () => {
    const created = await h.call('POST', '/access-requests', {
      token: finance, body: { reason: 'Treasury cover', roleCodes: ['treasury_officer'] },
    });
    expect(created.status).toBe(201);
    expect((await h.call('POST', `/access-requests/${created.body.id}/approve`, { token: finance, body: {} })).status).toBe(403);
    expect((await h.call('POST', `/access-requests/${created.body.id}/reject`, { token: finance, body: {} })).status).toBe(403);
    expect((await h.call('POST', `/access-requests/${created.body.id}/reject`, { token: cfo, body: {} })).status).toBe(204);
  });

  it('granting beyond the ask waits for a second checker; as asked applies at once', async () => {
    const created = await h.call('POST', '/access-requests', {
      token: employee, body: { reason: 'Purchase requisitions', typeCodes: ['PR'] },
    });
    expect(created.status).toBe(201);
    expect((await h.call('GET', '/dashboards/summary', { token: employee })).status).toBe(403);

    // The CFO grants a capability nobody asked for: maker of the excess, so it waits.
    const beyond = await h.call('POST', `/access-requests/${created.body.id}/approve`, {
      token: cfo, body: { capabilityKeys: ['reports.dashboards'] },
    });
    expect(beyond.status).toBe(202);
    expect(beyond.body.status).toBe('pending');
    const mine = await h.call('GET', '/access-requests/mine', { token: employee });
    expect(mine.body.items[0].status).toBe('pending');
    expect((await h.call('GET', '/dashboards/summary', { token: employee })).status).toBe(403);
    // Maker and beneficiary are both barred from checking it.
    expect((await approveChange(cfo, beyond.body.privilegeChangeRequestId)).status).toBe(403);
    expect((await approveChange(employee, beyond.body.privilegeChangeRequestId)).status).toBe(403);

    const approved = await approveChange(gm, beyond.body.privilegeChangeRequestId);
    expect(approved.status).toBe(200);
    expect((await h.call('GET', '/access-requests/mine', { token: employee })).body.items[0].status).toBe('approved');
    expect((await h.call('GET', '/dashboards/summary', { token: employee })).status).toBe(200);
    const me = await h.call('GET', '/me', { token: employee });
    expect(me.body.typeCodes).toContain('PR');
  });
});
