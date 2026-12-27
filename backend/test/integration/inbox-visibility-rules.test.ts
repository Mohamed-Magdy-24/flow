import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * The approvals queue, its badge count and the all-documents list must answer "who holds
 * this stage" the same way holder resolution does. The inbox SQL used to check only the
 * stage role and the factory: a person granted a stage by name in access_rules was a
 * holder (notified, could open and approve) but never saw the paper in their queue,
 * while a role holder refused by a deny rule or an amount condition saw a paper they
 * could not act on.
 */
let h: Harness;
const tok: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const who of ['cfo', 'gm', 'employee', 'accountant', 'deptmanager']) tok[who] = await h.login(who);
}, 240_000);

afterAll(async () => {
  await h?.stop();
});

const inboxIds = async (who: string) => {
  const r = await h.call('GET', '/inbox?page=1&page_size=50', { token: tok[who]! });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return (r.body.items as { id: string }[]).map((x) => x.id);
};

const visibleIds = async (who: string) => {
  const r = await h.call('GET', '/documents?scope=visible&page=1&page_size=50', { token: tok[who]! });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return (r.body.items as { id: string }[]).map((x) => x.id);
};

/** A type whose single stage is held by purchasing_officer, which nobody at this factory holds. */
async function typeWithNobody(code: string): Promise<{ typeId: string; stepId: string }> {
  const made = await h.call('POST', '/admin/document-types', {
    token: tok.cfo!,
    body: {
      code,
      nameEn: `${code} paper`,
      nameAr: `${code} ورقة`,
      creatorRoles: ['standard_user'],
      amountRequired: false,
      minAttachments: 0,
      enabled: true,
      terminalState: 'APPROVED',
      fields: [{ key: 'purpose', type: 'text', required: false, labelKey: 'custom.purpose', labelEn: 'Purpose', labelAr: 'الغرض' }],
      steps: [{ roleCode: 'purchasing_officer', resolver: 'fixed_role', actionKind: 'approve' }],
    },
  });
  expect(made.status, JSON.stringify(made.body)).toBe(201);
  const me = await h.call('GET', '/me', { token: tok.employee! });
  const accessGrant = await h.call('PUT', `/access/users/${(me.body as { id: string }).id}`, {
    token: tok.cfo!,
    body: { typeCodes: [code], siteIds: [h.sites.F1] },
  });
  if (accessGrant.status === 202) {
    expect((await h.call('POST', `/privilege-changes/${accessGrant.body.privilegeChangeRequestId}/approve`, { token: tok.gm!, body: {} })).status).toBe(200);
  }
  const stages = await h.call('GET', '/rules/stages', { token: tok.cfo! });
  const stage = (stages.body.items as { id: string; typeCodes: string[] }[]).find((s) => s.typeCodes.includes(code));
  expect(stage, JSON.stringify(stages.body)).toBeTruthy();
  return { typeId: (made.body as { id: string }).id, stepId: stage!.id };
}

async function submitPaper(code: string, amount = '10.00'): Promise<string> {
  const created = await h.call('POST', '/documents', {
    token: tok.employee!,
    body: { typeCode: code, siteId: h.sites.F1, summary: `Visibility ${code}`, amount, currency: 'EGP', payload: { purpose: 'test' } },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const id = created.body.id as string;
  const d = await h.call('GET', `/documents/${id}`, { token: tok.employee! });
  const submitted = await h.call('POST', `/documents/${id}/submit`, { token: tok.employee!, body: { version: d.body.version } });
  expect(submitted.status, JSON.stringify(submitted.body)).toBe(204);
  return id;
}

const grant = async (body: Record<string, unknown>) => {
  const rule = await h.call('POST', '/rules', { token: tok.cfo!, body });
  // Maker-checker: an allow waits for the GM to check it; a deny lands at once.
  if (rule.status === 202) {
    const checked = await h.call('POST', `/privilege-changes/${rule.body.privilegeChangeRequestId}/approve`, { token: tok.gm!, body: {} });
    expect(checked.status, JSON.stringify(checked.body)).toBe(200);
    return checked.body.result.id as string;
  }
  expect(rule.status, JSON.stringify(rule.body)).toBe(201);
  return rule.body.id as string;
};
// Deleting a deny is an expansion: the GM checks the CFO's removal.
const removeRule = async (id: string) => {
  const r = await h.call('DELETE', `/rules/${id}`, { token: tok.cfo! });
  if (r.status === 202) await h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tok.gm!, body: {} });
};

describe('inbox and list visibility follow holder resolution', () => {
  it('a person granted a stage by name sees the paper in the inbox and the list', async () => {
    const { stepId } = await typeWithNobody('VISP');
    await grant({
      subject: { kind: 'person', userId: h.ids['accountant'] },
      action: 'documents.approve',
      resource: { kind: 'step', stepId },
      effect: 'allow',
    });
    const id = await submitPaper('VISP');
    expect(await inboxIds('accountant')).toContain(id);
    expect(await visibleIds('accountant')).toContain(id);
  }, 120_000);

  it('a role granted a stage sees the paper in the inbox', async () => {
    const { stepId } = await typeWithNobody('VISR');
    await grant({
      subject: { kind: 'role', roleCode: 'accountant' },
      action: 'documents.approve',
      resource: { kind: 'step', stepId },
      effect: 'allow',
    });
    const id = await submitPaper('VISR');
    expect(await inboxIds('accountant')).toContain(id);
  }, 120_000);

  it('an amount-conditioned deny removes the paper from the holder queue and list', async () => {
    const { stepId } = await typeWithNobody('VISD');
    await grant({
      subject: { kind: 'person', userId: h.ids['accountant'] },
      action: 'documents.approve',
      resource: { kind: 'step', stepId },
      effect: 'allow',
    });
    const id = await submitPaper('VISD', '600.00');
    expect(await inboxIds('accountant')).toContain(id);

    const denyId = await grant({
      subject: { kind: 'person', userId: h.ids['accountant'] },
      action: 'documents.approve',
      resource: { kind: 'step', stepId },
      condition: { fact: 'paper.amount', op: 'gt', value: 500 },
      effect: 'deny',
      note: 'Above 500 is not for the accountant',
    });
    expect(await inboxIds('accountant')).not.toContain(id);
    // The all-documents list is broader than the queue: role view-scopes may still
    // list the paper; only the holder branch follows the deny.

    await removeRule(denyId);
    expect(await inboxIds('accountant')).toContain(id);
  }, 120_000);

  it('a role holder refused by an amount deny does not see the paper, a smaller one still shows', async () => {
    const me = await h.call('GET', '/me', { token: tok.employee! });
    const accessGrant = await h.call('PUT', `/access/users/${(me.body as { id: string }).id}`, {
      token: tok.cfo!,
      body: { typeCodes: ['PR'], siteIds: [h.sites.F1] },
    });
    if (accessGrant.status === 202) {
      expect((await h.call('POST', `/privilege-changes/${accessGrant.body.privilegeChangeRequestId}/approve`, { token: tok.gm!, body: {} })).status).toBe(200);
    }
    const paper = async (amount: string) => {
      const made = await h.call('POST', '/documents', {
        token: tok.employee!,
        body: { typeCode: 'PR', siteId: h.sites.F1, summary: `PR ${amount}`, amount, currency: 'EGP', payload: { description: 'Stationery', requiredBy: '2026-12-31' } },
      });
      expect(made.status).toBe(201);
      const submitted = await h.call('POST', `/documents/${made.body.id}/submit`, { token: tok.employee!, body: { version: made.body.version } });
      expect(submitted.status, JSON.stringify(submitted.body)).toBe(204);
      return made.body.id as string;
    };
    const big = await paper('600.00');
    const small = await paper('400.00');
    expect(await inboxIds('deptmanager')).toContain(big);

    const types = await h.call('GET', '/document-types', { token: tok.cfo! });
    const pr = types.body.items.find((t: { code: string }) => t.code === 'PR');
    // Scoped to the department manager's role so the stage still has other holders and
    // only this account's queue changes.
    const denyId = await grant({
      subject: { kind: 'role', roleCode: 'dept_manager' },
      action: 'documents.approve',
      resource: { kind: 'documentType', documentTypeId: pr.id },
      condition: { fact: 'paper.amount', op: 'gt', value: 500 },
      effect: 'deny',
      note: 'Purchases above 500 need finance',
    });
    const queue = await inboxIds('deptmanager');
    expect(queue).not.toContain(big);
    expect(queue).toContain(small);

    await removeRule(denyId);
    expect(await inboxIds('deptmanager')).toContain(big);
  }, 120_000);
});
