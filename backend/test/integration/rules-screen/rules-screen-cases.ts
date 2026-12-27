import { describe, expect, it } from 'vitest';
import { ctx, removeRule, hardDenyAmount } from './setup.js';

describe('the rules screen', () => {
  it('opens for a position that holds access.rules.view and refuses everyone else by name', async () => {
    const ok = await ctx.h.call('GET', '/rules', { token: ctx.cfo });
    expect(ok.status).toBe(200);
    expect(ok.body.rules.length).toBeGreaterThan(100);
    expect(ok.body.actions.map((a: { code: string }) => a.code)).toContain('documents.viewAmount');
    const no = await ctx.h.call('GET', '/rules', { token: ctx.employee });
    expect(no.status).toBe(403);
    expect(no.body.error.ruleReason).toBe('no-matching-rule');
  });
  it('creates a hard deny, shows it on the why panel, and records who did it', async () => {
    const created = await ctx.h.call('POST', '/rules', { token: ctx.cfo, body: hardDenyAmount() });
    expect(created.status).toBe(201);
    expect(created.body.code).toContain('manual:documents.viewAmount');
    const why = await ctx.h.call('GET', `/rules/why?userId=${ctx.h.ids.employee}&documentId=${ctx.docId}&action=documents.viewAmount`, { token: ctx.cfo });
    expect(why.status).toBe(200);
    const row = why.body.rows[0];
    expect(row.allowed).toBe(false);
    expect(row.reason).toBe('hard-deny');
    expect(row.decidedBy).toBe(created.body.code);
    expect(row.rules[0].hardDeny).toBe(true);
    // The paper itself no longer carries the amount for that account.
    const detail = await ctx.h.call('GET', `/documents/${ctx.docId}`, { token: ctx.employee });
    expect('amount' in detail.body).toBe(false);
    const history = await ctx.h.call('GET', '/rules/history', { token: ctx.cfo });
    const entry = history.body.entries.find((e: { after: { code?: string } }) => e.after?.code === created.body.code);
    expect(entry).toBeTruthy();
    expect(entry.action).toBe('create');
    expect(entry.actorName).toBeTruthy();
    expect(entry.at).toBeTruthy();
    await removeRule(created.body.id);
    const back = await ctx.h.call('GET', `/documents/${ctx.docId}`, { token: ctx.employee });
    expect(back.body.amount).toBe('400.00');
  });
  it('says in words when nothing allowed the action', async () => {
    const why = await ctx.h.call('GET', `/rules/why?userId=${ctx.h.ids.employee}&action=admin.userRoles`, { token: ctx.cfo });
    expect(why.status).toBe(200);
    expect(why.body.rows[0].allowed).toBe(false);
    expect(why.body.rows[0].reason).toBe('no-matching-rule');
    expect(why.body.rows[0].decidedBy).toBeNull();
    expect(why.body.rows[0].rules).toEqual([]);
  });
  it('edits a rule and keeps the change in the log, and refuses to edit a rule the access screen wrote', async () => {
    const created = await ctx.h.call('POST', '/rules', { token: ctx.cfo, body: { ...hardDenyAmount(), hardDeny: false, effect: 'deny' } });
    const patched = await ctx.h.call('PATCH', `/rules/${created.body.id}`, { token: ctx.cfo, body: { ...hardDenyAmount(), hardDeny: false, effect: 'deny', priority: -5 } });
    expect(patched.status).toBe(204);
    const history = await ctx.h.call('GET', `/rules/history?code=${created.body.code}`, { token: ctx.cfo });
    expect(history.body.entries.map((e: { action: string }) => e.action)).toEqual(['update', 'create']);
    const generated = await ctx.h.call('GET', '/rules', { token: ctx.cfo });
    const generatedRule = generated.body.rules.find((r: { origin: string }) => r.origin === 'generated');
    const refused = await ctx.h.call('PATCH', `/rules/${generatedRule.id}`, { token: ctx.cfo, body: hardDenyAmount() });
    expect(refused.status).toBe(422);
    await removeRule(created.body.id);
  });
  it('answers who can do what for a person and for a paper', async () => {
    const person = await ctx.h.call('GET', `/rules/who/person/${ctx.h.ids.employee}`, { token: ctx.cfo });
    expect(person.status).toBe(200);
    const row = person.body.rows.find((r: { action: string }) => r.action === 'documents.pay');
    expect(row.allowed).toBe(false);
    expect(row.ruleCode).toBeNull();
    const print = person.body.rows.find((r: { action: string }) => r.action === 'papers.print');
    expect(print.allowed).toBe(true);
    const paper = await ctx.h.call('GET', `/rules/who/paper/${ctx.docId}`, { token: ctx.cfo });
    expect(paper.status).toBe(200);
    expect(paper.body.paper.typeCode).toBe('CDV');
    expect(paper.body.paper.siteCode).toBeTruthy();
    expect(paper.body.people.length).toBeGreaterThan(0);
    const creator = paper.body.people.find((p: { id: string }) => p.id === ctx.h.ids.employee);
    expect(creator.mayOpen).toBe(true);
    expect(creator.actions.find((a: { action: string }) => a.action === 'documents.viewAmount').allowed).toBe(true);
  });
});
