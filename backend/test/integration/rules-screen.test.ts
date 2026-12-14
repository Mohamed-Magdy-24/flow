import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
let cfo = '';
let employee = '';
let docId = '';

beforeAll(async () => {
  h = await startHarness();
  cfo = await h.login('cfo');
  employee = await h.login('employee');
  const r = await h.call('POST', '/documents', {
    token: employee,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Rules screen', amount: '400.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } },
  });
  docId = r.body.id;
}, 120_000);

afterAll(async () => {
  await h?.stop();
});

const hardDenyAmount = () => ({
  subject: { kind: 'everyone' },
  action: 'documents.viewAmount',
  resource: { kind: 'global' },
  effect: 'deny',
  hardDeny: true,
  note: 'Cost fields stay closed',
});

describe('the rules screen', () => {
  it('opens for a position that holds access.rules.view and refuses everyone else by name', async () => {
    const ok = await h.call('GET', '/rules', { token: cfo });
    expect(ok.status).toBe(200);
    expect(ok.body.rules.length).toBeGreaterThan(100);
    expect(ok.body.actions.map((a: { code: string }) => a.code)).toContain('documents.viewAmount');
    const no = await h.call('GET', '/rules', { token: employee });
    expect(no.status).toBe(403);
    expect(no.body.error.ruleReason).toBe('no-matching-rule');
  });

  it('creates a hard deny, shows it on the why panel, and records who did it', async () => {
    const created = await h.call('POST', '/rules', { token: cfo, body: hardDenyAmount() });
    expect(created.status).toBe(201);
    expect(created.body.code).toContain('manual:documents.viewAmount');

    const why = await h.call('GET', `/rules/why?userId=${h.ids.employee}&documentId=${docId}&action=documents.viewAmount`, { token: cfo });
    expect(why.status).toBe(200);
    const row = why.body.rows[0];
    expect(row.allowed).toBe(false);
    expect(row.reason).toBe('hard-deny');
    expect(row.decidedBy).toBe(created.body.code);
    expect(row.rules[0].hardDeny).toBe(true);

    // The paper itself no longer carries the amount for that account.
    const detail = await h.call('GET', `/documents/${docId}`, { token: employee });
    expect('amount' in detail.body).toBe(false);

    const history = await h.call('GET', '/rules/history', { token: cfo });
    const entry = history.body.entries.find((e: { after: { code?: string } }) => e.after?.code === created.body.code);
    expect(entry).toBeTruthy();
    expect(entry.action).toBe('create');
    expect(entry.actorName).toBeTruthy();
    expect(entry.at).toBeTruthy();

    await h.call('DELETE', `/rules/${created.body.id}`, { token: cfo });
    const back = await h.call('GET', `/documents/${docId}`, { token: employee });
    expect(back.body.amount).toBe('400.00');
  });

  it('says in words when nothing allowed the action', async () => {
    const why = await h.call('GET', `/rules/why?userId=${h.ids.employee}&action=admin.userRoles`, { token: cfo });
    expect(why.status).toBe(200);
    expect(why.body.rows[0].allowed).toBe(false);
    expect(why.body.rows[0].reason).toBe('no-matching-rule');
    expect(why.body.rows[0].decidedBy).toBeNull();
    expect(why.body.rows[0].rules).toEqual([]);
  });

  it('edits a rule and keeps the change in the log, and refuses to edit a rule the access screen wrote', async () => {
    const created = await h.call('POST', '/rules', { token: cfo, body: { ...hardDenyAmount(), hardDeny: false, effect: 'deny' } });
    const patched = await h.call('PATCH', `/rules/${created.body.id}`, { token: cfo, body: { ...hardDenyAmount(), hardDeny: false, effect: 'deny', priority: -5 } });
    expect(patched.status).toBe(204);
    const history = await h.call('GET', `/rules/history?code=${created.body.code}`, { token: cfo });
    expect(history.body.entries.map((e: { action: string }) => e.action)).toEqual(['update', 'create']);
    const generated = await h.call('GET', '/rules', { token: cfo });
    const generatedRule = generated.body.rules.find((r: { origin: string }) => r.origin === 'generated');
    const refused = await h.call('PATCH', `/rules/${generatedRule.id}`, { token: cfo, body: hardDenyAmount() });
    expect(refused.status).toBe(422);
    await h.call('DELETE', `/rules/${created.body.id}`, { token: cfo });
  });

  it('answers who can do what for a person and for a paper', async () => {
    const person = await h.call('GET', `/rules/who/person/${h.ids.employee}`, { token: cfo });
    expect(person.status).toBe(200);
    const row = person.body.rows.find((r: { action: string }) => r.action === 'documents.pay');
    expect(row.allowed).toBe(false);
    expect(row.ruleCode).toBeNull();
    const print = person.body.rows.find((r: { action: string }) => r.action === 'papers.print');
    expect(print.allowed).toBe(true);

    const paper = await h.call('GET', `/rules/who/paper/${docId}`, { token: cfo });
    expect(paper.status).toBe(200);
    expect(paper.body.paper.typeCode).toBe('CDV');
    expect(paper.body.paper.siteCode).toBeTruthy();
    expect(paper.body.people.length).toBeGreaterThan(0);
    const creator = paper.body.people.find((p: { id: string }) => p.id === h.ids.employee);
    expect(creator.mayOpen).toBe(true);
    expect(creator.actions.find((a: { action: string }) => a.action === 'documents.viewAmount').allowed).toBe(true);
  });
});

describe('a resource and a condition in one rule', () => {
  async function paper(typeCode: string, amount: string): Promise<string> {
    const body =
      typeCode === 'PR'
        ? { typeCode, siteId: h.sites.F1, summary: `PR ${amount}`, amount, currency: 'EGP', payload: { description: 'Stationery', requiredBy: '2026-12-31' } }
        : { typeCode, siteId: h.sites.F1, summary: `CDV ${amount}`, amount, currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } };
    const r = await h.call('POST', '/documents', { token: employee, body });
    expect(r.status).toBe(201);
    return r.body.id;
  }

  it('denies an approval above 500 on purchase requisitions, in one row, and explains both halves', async () => {
    const types = await h.call('GET', '/document-types', { token: cfo });
    const pr = types.body.items.find((x: { code: string }) => x.code === 'PR');
    expect(pr).toBeTruthy();
    const created = await h.call('POST', '/rules', {
      token: cfo,
      body: {
        subject: { kind: 'everyone' },
        action: 'documents.approve',
        resource: { kind: 'documentType', documentTypeId: pr.id },
        condition: { fact: 'paper.amount', op: 'gt', value: 500 },
        effect: 'deny',
        note: 'Purchase requests above 500 need finance',
      },
    });
    expect(created.status).toBe(201);

    const ask = async (documentId: string) =>
      (await h.call('GET', `/rules/why?userId=${h.ids.employee}&documentId=${documentId}&action=documents.approve`, { token: cfo })).body.rows[0];

    const big = await ask(await paper('PR', '600.00'));
    expect(big.allowed).toBe(false);
    expect(big.decidedBy).toBe(created.body.code);
    expect(big.rules[0].resource.kind).toBe('documentType');
    expect(big.rules[0].condition).toEqual({ fact: 'paper.amount', op: 'gt', value: 500 });

    // The same type below the limit is allowed, and another type above the limit is allowed: the two
    // halves of the rule have to hold together for it to apply.
    expect((await ask(await paper('PR', '400.00'))).allowed).toBe(true);
    expect((await ask(await paper('CDV', '600.00'))).allowed).toBe(true);

    const list = await h.call('GET', '/rules', { token: cfo });
    const row = list.body.rules.find((r: { code: string }) => r.code === created.body.code);
    expect(row.resource.kind).toBe('documentType');
    expect(row.condition).toEqual({ fact: 'paper.amount', op: 'gt', value: 500 });

    await h.call('DELETE', `/rules/${created.body.id}`, { token: cfo });
  });

  it('refuses a second rule that says exactly what an existing one says, and says so', async () => {
    const body = {
      subject: { kind: 'everyone' },
      action: 'documents.viewAmount',
      resource: { kind: 'global' },
      effect: 'deny',
      hardDeny: true,
    };
    const first = await h.call('POST', '/rules', { token: cfo, body });
    expect(first.status).toBe(201);

    const second = await h.call('POST', '/rules', { token: cfo, body });
    expect(second.status).toBe(422);
    expect(JSON.stringify(second.body)).toContain('A rule like this already exists');

    // One row in the list, not two: the refusal is what keeps the list worth reading.
    const list = await h.call('GET', '/rules', { token: cfo });
    const twins = list.body.rules.filter(
      (r: { action: string; hardDeny: boolean }) => r.action === 'documents.viewAmount' && r.hardDeny,
    );
    expect(twins).toHaveLength(1);

    await h.call('DELETE', `/rules/${first.body.id}`, { token: cfo });
  });

  it('keeps the whole rule in the change log, so a removed rule can still be said in words', async () => {
    const created = await h.call('POST', '/rules', {
      token: cfo,
      body: {
        subject: { kind: 'everyone' },
        action: 'documents.approve',
        resource: { kind: 'global' },
        condition: { fact: 'paper.amount', op: 'gt', value: 900 },
        effect: 'deny',
      },
    });
    expect(created.status).toBe(201);
    expect((await h.call('DELETE', `/rules/${created.body.id}`, { token: cfo })).status).toBe(204);

    const log = await h.call('GET', '/rules/history', { token: cfo });
    const removed = log.body.entries.find((e: { action: string; before?: { code?: string } }) => e.action === 'delete' && e.before?.code === created.body.code);
    expect(removed).toBeTruthy();
    expect(removed.before.action).toBe('documents.approve');
    expect(removed.before.effect).toBe('deny');
    expect(removed.before.subject.kind).toBe('everyone');
    expect(removed.before.resource.kind).toBe('global');
    expect(removed.before.condition).toEqual({ fact: 'paper.amount', op: 'gt', value: 900 });
    expect(removed.actorName).toBeTruthy();
  });
});
