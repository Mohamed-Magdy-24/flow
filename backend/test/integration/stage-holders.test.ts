import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A stage is held by whoever can actually act on it: the role at the factory, the resolved department
 * manager, a person a rule granted the stage by name, and an active delegate of any of them. The route
 * check at submit used to count only the first two, so a stage the CFO had granted to one person, or
 * that a manager on leave had delegated, was refused with "would reach nobody" while the paper's own
 * screen named the holder.
 */
let h: Harness;
const tok: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const who of ['cfo', 'employee', 'accountant', 'deptmanager']) tok[who] = await h.login(who);
}, 240_000);

afterAll(async () => {
  await h?.stop();
});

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
  const typeId = (made.body as { id: string }).id;
  const me = await h.call('GET', '/me', { token: tok.employee! });
  await h.call('PUT', `/access/users/${(me.body as { id: string }).id}`, {
    token: tok.cfo!,
    body: { typeCodes: [code], siteIds: [h.sites.F1] },
  });
  const stages = await h.call('GET', '/rules/stages', { token: tok.cfo! });
  const stage = (stages.body.items as { id: string; typeCodes: string[] }[]).find((s) => s.typeCodes.includes(code));
  expect(stage, JSON.stringify(stages.body)).toBeTruthy();
  return { typeId, stepId: stage!.id };
}

async function draftAndSubmit(code: string) {
  const created = await h.call('POST', '/documents', {
    token: tok.employee!,
    body: { typeCode: code, siteId: h.sites.F1, summary: `Stage holder ${code}`, amount: '10.00', currency: 'EGP', payload: { purpose: 'test' } },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const id = created.body.id as string;
  const d = await h.call('GET', `/documents/${id}`, { token: tok.employee! });
  const submitted = await h.call('POST', `/documents/${id}/submit`, { token: tok.employee!, body: { version: d.body.version } });
  return { id, submitted };
}

describe('who can hold a stage, as the route check asks it', () => {
  it('refuses a stage nobody holds, then accepts the same stage once a rule names a person for it', async () => {
    const code = 'SGH';
    const { stepId } = await typeWithNobody(code);

    const before = await draftAndSubmit(code);
    expect(before.submitted.status, JSON.stringify(before.submitted.body)).toBe(422);
    expect(before.submitted.body.error.fields.step).toBe('no_holder');

    const rule = await h.call('POST', '/rules', {
      token: tok.cfo!,
      body: {
        subject: { kind: 'person', userId: h.ids['accountant'] },
        action: 'documents.approve',
        resource: { kind: 'step', stepId },
        effect: 'allow',
      },
    });
    expect(rule.status, JSON.stringify(rule.body)).toBe(201);

    // The stage now reaches somebody, so the paper is accepted into the route.
    const after = await draftAndSubmit(code);
    expect(after.submitted.status, JSON.stringify(after.submitted.body)).toBe(204);

    // And the paper's own screen names that person, because it asks the same question.
    const detail = await h.call('GET', `/documents/${after.id}`, { token: tok.employee! });
    const names = (detail.body.pendingHolders as { id: string; name: string }[]).map((x) => x.id);
    expect(names).toContain(h.ids['accountant']);
  }, 120_000);

  it('accepts a stage whose only holder has delegated it to a colleague, and names the delegate', async () => {
    const code = 'SGX';
    const { stepId } = await typeWithNobody(code);
    // The stage is held by nobody at the factory. One person is granted it by a rule, and that person
    // delegates it: the delegate is a holder too, and the route check used to ignore that.
    await h.call('POST', '/rules', {
      token: tok.cfo!,
      body: {
        subject: { kind: 'person', userId: h.ids['accountant'] },
        action: 'documents.approve',
        resource: { kind: 'step', stepId },
        effect: 'allow',
      },
    });
    const day = 24 * 60 * 60 * 1000;
    const delegation = await h.call('POST', '/delegations', {
      token: tok.accountant!,
      body: { delegateId: h.ids['deptmanager'], startsAt: new Date(Date.now() - 60_000).toISOString(), endsAt: new Date(Date.now() + day).toISOString() },
    });
    expect(delegation.status, JSON.stringify(delegation.body)).toBe(201);

    const submitted = await draftAndSubmit(code);
    expect(submitted.submitted.status, JSON.stringify(submitted.submitted.body)).toBe(204);

    // The panel names both the holder and the person acting for them, from the same resolution.
    const detail = await h.call('GET', `/documents/${submitted.id}`, { token: tok.employee! });
    const holders = detail.body.pendingHolders as { id: string; onBehalfOfName?: string }[];
    expect(holders.map((x) => x.id)).toContain(h.ids['accountant']);
    expect(holders.map((x) => x.id)).toContain(h.ids['deptmanager']);
    expect(holders.find((x) => x.id === h.ids['deptmanager'])?.onBehalfOfName).toBeTruthy();
  }, 120_000);
});
