import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tok: Record<string, string> = {};

beforeAll(async () => {
  h.value = await startHarness();
  for (const who of ['cfo', 'gm', 'employee', 'accountant', 'deptmanager']) tok[who] = await h.value.login(who);
}, 240_000);

afterAll(async () => {
  await h.value?.stop();
});

export const checked = async (r: { status: number; body: { privilegeChangeRequestId?: string } }, applied: number) => {
  if (r.status !== 202) return r.status;
  const approved = await h.value.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tok.gm!, body: {} });
  return approved.status === 200 ? applied : approved.status;
};

export async function typeWithNobody(code: string): Promise<{ typeId: string; stepId: string }> {
  const made = await h.value.call('POST', '/admin/document-types', {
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
  const me = await h.value.call('GET', '/me', { token: tok.employee! });
  const accessGrant = await h.value.call('PUT', `/access/users/${(me.body as { id: string }).id}`, {
    token: tok.cfo!,
    body: { typeCodes: [code], siteIds: [h.value.sites.F1] },
  });
  expect(await checked(accessGrant, 204)).toBe(204);
  const stages = await h.value.call('GET', '/rules/stages', { token: tok.cfo! });
  const stage = (stages.body.items as { id: string; typeCodes: string[] }[]).find((s) => s.typeCodes.includes(code));
  expect(stage, JSON.stringify(stages.body)).toBeTruthy();
  return { typeId, stepId: stage!.id };
}

export async function draftAndSubmit(code: string) {
  const created = await h.value.call('POST', '/documents', {
    token: tok.employee!,
    body: { typeCode: code, siteId: h.value.sites.F1, summary: `Stage holder ${code}`, amount: '10.00', currency: 'EGP', payload: { purpose: 'test' } },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const id = created.body.id as string;
  const d = await h.value.call('GET', `/documents/${id}`, { token: tok.employee! });
  const submitted = await h.value.call('POST', `/documents/${id}/submit`, { token: tok.employee!, body: { version: d.body.version } });
  return { id, submitted };
}

describe('who can hold a stage, as the route check asks it', () => {
  it('refuses a stage nobody holds, then accepts the same stage once a rule names a person for it', async () => {
    const code = 'SGH';
    const { stepId } = await typeWithNobody(code);

    const before = await draftAndSubmit(code);
    expect(before.submitted.status, JSON.stringify(before.submitted.body)).toBe(422);
    expect(before.submitted.body.error.fields.step).toBe('no_holder');

    const rule = await h.value.call('POST', '/rules', {
      token: tok.cfo!,
      body: {
        subject: { kind: 'person', userId: h.value.ids['accountant'] },
        action: 'documents.approve',
        resource: { kind: 'step', stepId },
        effect: 'allow',
      },
    });
    expect(await checked(rule, 201), JSON.stringify(rule.body)).toBe(201);

    // The stage now reaches somebody, so the paper is accepted into the route.
    const after = await draftAndSubmit(code);
    expect(after.submitted.status, JSON.stringify(after.submitted.body)).toBe(204);

    // And the paper's own screen names that person, because it asks the same question.
    const detail = await h.value.call('GET', `/documents/${after.id}`, { token: tok.employee! });
    const names = (detail.body.pendingHolders as { id: string; name: string }[]).map((x) => x.id);
    expect(names).toContain(h.value.ids['accountant']);
  }, 120_000);

  it('accepts a stage whose only holder has delegated it to a colleague, and names the delegate', async () => {
    const code = 'SGX';
    const { stepId } = await typeWithNobody(code);
    // The stage is held by nobody at the factory. One person is granted it by a rule, and that person
    // delegates it: the delegate is a holder too, and the route check used to ignore that.
    const rule = await h.value.call('POST', '/rules', {
      token: tok.cfo!,
      body: {
        subject: { kind: 'person', userId: h.value.ids['accountant'] },
        action: 'documents.approve',
        resource: { kind: 'step', stepId },
        effect: 'allow',
      },
    });
    expect(await checked(rule, 201)).toBe(201);
    const day = 24 * 60 * 60 * 1000;
    const delegation = await h.value.call('POST', '/delegations', {
      token: tok.accountant!,
      body: { delegateId: h.value.ids['deptmanager'], startsAt: new Date(Date.now() - 60_000).toISOString(), endsAt: new Date(Date.now() + day).toISOString() },
    });
    expect(delegation.status, JSON.stringify(delegation.body)).toBe(201);
    // The delegate's acceptance is what puts it in force (his section 32).
    const accepted = await h.value.call('POST', `/delegations/${(delegation.body as { id: string }).id}/accept`, { token: tok.deptmanager! });
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(200);

    const submitted = await draftAndSubmit(code);
    expect(submitted.submitted.status, JSON.stringify(submitted.submitted.body)).toBe(204);

    // The panel names both the holder and the person acting for them, from the same resolution.
    const detail = await h.value.call('GET', `/documents/${submitted.id}`, { token: tok.employee! });
    const holders = detail.body.pendingHolders as { id: string; onBehalfOfName?: string }[];
    expect(holders.map((x) => x.id)).toContain(h.value.ids['accountant']);
    expect(holders.map((x) => x.id)).toContain(h.value.ids['deptmanager']);
    expect(holders.find((x) => x.id === h.value.ids['deptmanager'])?.onBehalfOfName).toBeTruthy();
  }, 120_000);
});
