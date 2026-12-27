import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * The test that would have caught the gate failure: a deny on a document type with a condition on the
 * amount, attempted through the real approval route. The engine's question about a stage has to carry
 * the paper, or a rule about the type and the amount never matches and the approval goes through.
 */
let h: Harness;
let cfo = '';
let gm = '';
let employee = '';
let approver = '';

beforeAll(async () => {
  h = await startHarness();
  cfo = await h.login('cfo');
  gm = await h.login('gm');
  employee = await h.login('employee');
  approver = await h.login('deptmanager');
}, 120_000);

afterAll(async () => {
  await h?.stop();
});

const paper = async (amount: string, expected = 204) => {
  const made = await h.call('POST', '/documents', {
    token: employee,
    body: { typeCode: 'PR', siteId: h.sites.F1, summary: `PR ${amount}`, amount, currency: 'EGP', payload: { description: 'Stationery', requiredBy: '2026-12-31' } },
  });
  expect(made.status).toBe(201);
  const submitted = await h.call('POST', `/documents/${made.body.id}/submit`, { token: employee, body: { version: made.body.version } });
  expect(submitted.status, JSON.stringify(submitted.body)).toBe(expected);
  if (expected === 422) expect(submitted.body.error.fields.step).toBe('no_holder');
  return made.body.id as string;
};

describe('a deny about the paper decides the stage', () => {
  it('refuses an approval above the amount and names the rule, and lets one below through', async () => {
    // This paper is already in review when the new rule starts applying.
    const big = await paper('600.00');
    const types = await h.call('GET', '/document-types', { token: cfo });
    const pr = types.body.items.find((t: { code: string }) => t.code === 'PR');
    const rule = await h.call('POST', '/rules', {
      token: cfo,
      body: {
        subject: { kind: 'everyone' },
        action: 'documents.approve',
        resource: { kind: 'documentType', documentTypeId: pr.id },
        condition: { fact: 'paper.amount', op: 'gt', value: 500 },
        effect: 'deny',
        note: 'Purchases above 500 need finance',
      },
    });
    expect(rule.status).toBe(201);

    // A new paper cannot be submitted into the same now-uncovered stage.
    await paper('600.00', 422);
    const before = await h.call('GET', `/documents/${big}`, { token: cfo });
    const refused = await h.call('POST', `/documents/${big}/approve`, { token: approver, body: { version: before.body.version } });
    expect(refused.status).toBe(403);
    expect(JSON.stringify(refused.body)).toContain(rule.body.code);

    // The paper did not move: same status, same step.
    const after = await h.call('GET', `/documents/${big}`, { token: cfo });
    expect(after.body.status).toBe(before.body.status);
    expect(after.body.currentStep).toBe(before.body.currentStep);

    // The other direction: the same stage, below the amount, is allowed.
    const small = await paper('400.00');
    const beforeSmall = await h.call('GET', `/documents/${small}`, { token: cfo });
    expect((await h.call('POST', `/documents/${small}/approve`, { token: approver, body: { version: beforeSmall.body.version } })).status).toBe(204);

    { const del = await h.call('DELETE', `/rules/${rule.body.id}`, { token: cfo }); if (del.status === 202) await h.call('POST', `/privilege-changes/${del.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} }); }
  });
});

describe('a stage refused because a rule blocks its only holder', () => {
  it('names the rule and the amount instead of saying no manager is set', async () => {
    const types = await h.call('GET', '/document-types', { token: cfo });
    const pr = types.body.items.find((t: { code: string }) => t.code === 'PR');
    const rule = await h.call('POST', '/rules', {
      token: cfo,
      body: {
        subject: { kind: 'everyone' },
        action: 'documents.approve',
        resource: { kind: 'documentType', documentTypeId: pr.id },
        condition: { fact: 'paper.amount', op: 'gt', value: 500 },
        effect: 'deny',
        note: 'Purchases above 500 need finance',
      },
    });
    expect(rule.status).toBe(201);

    const made = await h.call('POST', '/documents', {
      token: employee,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'PR 600 rule', amount: '600.00', currency: 'EGP', payload: { description: 'Stationery', requiredBy: '2026-12-31' } },
    });
    expect(made.status).toBe(201);
    const submitted = await h.call('POST', `/documents/${made.body.id}/submit`, { token: employee, body: { version: made.body.version } });
    expect(submitted.status, JSON.stringify(submitted.body)).toBe(422);
    const fields = submitted.body.error.fields;
    expect(fields.step).toBe('no_holder');
    // The department manager is set. The amount rule is what stopped the stage, and the refusal has
    // to say so: telling the reader to set a manager who is already set is a dead end.
    expect(fields.reason).toBe('holder_rule_amount');
    expect(fields.amount).toBe('600.00');
    expect(fields.rule).toContain('Purchases above 500 need finance');
    const message = submitted.body.error.message as string;
    expect(message).toContain('Purchases above 500 need finance');
    expect(message).toContain('600.00');
    expect(message.toLowerCase()).not.toContain('is not set');
    { const del = await h.call('DELETE', `/rules/${rule.body.id}`, { token: cfo }); if (del.status === 202) await h.call('POST', `/privilege-changes/${del.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} }); }
  });
});
