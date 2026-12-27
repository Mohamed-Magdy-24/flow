import { describe, expect, it } from 'vitest';
import { ctx, removeRule } from './setup.js';

describe('a resource and a condition in one rule', () => {
  async function paper(typeCode: string, amount: string): Promise<string> {
    const body =
      typeCode === 'PR'
        ? { typeCode, siteId: ctx.h.sites.F1, summary: `PR ${amount}`, amount, currency: 'EGP', payload: { description: 'Stationery', requiredBy: '2026-12-31' } }
        : { typeCode, siteId: ctx.h.sites.F1, summary: `CDV ${amount}`, amount, currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } };
    const r = await ctx.h.call('POST', '/documents', { token: ctx.employee, body });
    expect(r.status).toBe(201);
    return r.body.id;
  }

  it('denies an approval above 500 on purchase requisitions, in one row, and explains both halves', async () => {
    const types = await ctx.h.call('GET', '/document-types', { token: ctx.cfo });
    const pr = types.body.items.find((x: { code: string }) => x.code === 'PR');
    expect(pr).toBeTruthy();
    const created = await ctx.h.call('POST', '/rules', {
      token: ctx.cfo,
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
      (await ctx.h.call('GET', `/rules/why?userId=${ctx.h.ids.employee}&documentId=${documentId}&action=documents.approve`, { token: ctx.cfo })).body.rows[0];

    const big = await ask(await paper('PR', '600.00'));
    expect(big.allowed).toBe(false);
    expect(big.decidedBy).toBe(created.body.code);
    expect(big.rules[0].resource.kind).toBe('documentType');
    expect(big.rules[0].condition).toEqual({ fact: 'paper.amount', op: 'gt', value: 500 });

    // The same type below the limit is allowed, and another type above the limit is allowed: the two
    // halves of the rule have to hold together for it to apply.
    expect((await ask(await paper('PR', '400.00'))).allowed).toBe(true);
    expect((await ask(await paper('CDV', '600.00'))).allowed).toBe(true);

    const list = await ctx.h.call('GET', '/rules', { token: ctx.cfo });
    const row = list.body.rules.find((r: { code: string }) => r.code === created.body.code);
    expect(row.resource.kind).toBe('documentType');
    expect(row.condition).toEqual({ fact: 'paper.amount', op: 'gt', value: 500 });

    await removeRule(created.body.id);
  });

  it('refuses a second rule that says exactly what an existing one says, and says so', async () => {
    const body = {
      subject: { kind: 'everyone' },
      action: 'documents.viewAmount',
      resource: { kind: 'global' },
      effect: 'deny',
      hardDeny: true,
    };
    const first = await ctx.h.call('POST', '/rules', { token: ctx.cfo, body });
    expect(first.status).toBe(201);

    const second = await ctx.h.call('POST', '/rules', { token: ctx.cfo, body });
    expect(second.status).toBe(422);
    expect(JSON.stringify(second.body)).toContain('A rule like this already exists');

    // One row in the list, not two: the refusal is what keeps the list worth reading.
    const list = await ctx.h.call('GET', '/rules', { token: ctx.cfo });
    const twins = list.body.rules.filter(
      (r: { action: string; hardDeny: boolean }) => r.action === 'documents.viewAmount' && r.hardDeny,
    );
    expect(twins).toHaveLength(1);

    await removeRule(first.body.id);
  });

  it('keeps the whole rule in the change log, so a removed rule can still be said in words', async () => {
    const created = await ctx.h.call('POST', '/rules', {
      token: ctx.cfo,
      body: {
        subject: { kind: 'everyone' },
        action: 'documents.approve',
        resource: { kind: 'global' },
        condition: { fact: 'paper.amount', op: 'gt', value: 900 },
        effect: 'deny',
      },
    });
    expect(created.status).toBe(201);
    expect((await removeRule(created.body.id)).status).toBe(202); // deleting a deny waits for the checker

    const log = await ctx.h.call('GET', '/rules/history', { token: ctx.cfo });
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
