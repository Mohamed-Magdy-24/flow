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

describe('a stage only the paper creator could hold', () => {
  it('is refused at submit, in words that say what to do about it', async () => {
    // A department manager who raises a paper for their own department is the resolved holder of the
    // first stage, and nobody may approve a paper they raised themselves: accepted, the paper would sit
    // in front of them forever with nothing on the screen saying why.
    const made = await h.call('POST', '/admin/document-types', {
      token: tok.cfo!,
      body: {
        code: 'SGC',
        nameEn: 'Own department paper',
        nameAr: 'ورقة الإدارة',
        creatorRoles: ['dept_manager'],
        amountRequired: false,
        minAttachments: 0,
        enabled: true,
        terminalState: 'APPROVED',
        fields: [{ key: 'purpose', type: 'text', required: false, labelKey: 'custom.purpose', labelEn: 'Purpose', labelAr: 'الغرض' }],
        steps: [{ roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve' }],
      },
    });
    expect(made.status, JSON.stringify(made.body)).toBe(201);
    const me = await h.call('GET', '/me', { token: tok.deptmanager! });
    await h.call('PUT', `/access/users/${(me.body as { id: string }).id}`, {
      token: tok.cfo!,
      body: { typeCodes: ['SGC'], siteIds: [h.sites.F1] },
    });

    const created = await h.call('POST', '/documents', {
      token: tok.deptmanager!,
      body: { typeCode: 'SGC', siteId: h.sites.F1, summary: 'My own department', amount: '10.00', currency: 'EGP', payload: { purpose: 'own' } },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = created.body.id as string;
    const d = await h.call('GET', `/documents/${id}`, { token: tok.deptmanager! });
    const submitted = await h.call('POST', `/documents/${id}/submit`, { token: tok.deptmanager!, body: { version: d.body.version } });

    expect(submitted.status, JSON.stringify(submitted.body)).toBe(422);
    expect(submitted.body.error.fields.step).toBe('creator_is_only_holder');
    // The sentence names the dead end and the way out of it, not just that something is wrong.
    const message = String(submitted.body.error.message);
    expect(message).toContain('held only by you');
    expect(message).toContain('nobody can approve a paper they raised themselves');
    expect(message).toContain('Delegate');
    // Nothing was accepted: the paper is still a draft the person can act on.
    expect((await h.call('GET', `/documents/${id}`, { token: tok.deptmanager! })).body.status).toBe('DRAFT');

    const { rows } = await h.pool.query<{ id: string }>(
      'SELECT ws.id FROM workflow_steps ws JOIN document_types dt ON dt.workflow_id = ws.workflow_id WHERE dt.id = $1', [made.body.id],
    );
    const grant = await h.call('POST', '/rules', { token: tok.cfo!, body: {
      subject: { kind: 'person', userId: h.ids.accountant }, action: 'documents.approve',
      resource: { kind: 'step', stepId: rows[0]!.id }, effect: 'allow',
    } });
    expect(grant.status, JSON.stringify(grant.body)).toBe(201);
    // The department manager is the creator. Nobody else can cover this route except the named person.
    const accepted = await h.call('POST', `/documents/${id}/submit`, { token: tok.deptmanager!, body: { version: d.body.version } });
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(204);
    const ready = await h.call('GET', `/documents/${id}`, { token: tok.accountant! });
    expect(ready.status, JSON.stringify(ready.body)).toBe(200);
    expect(ready.body.actions.approve).toBe(true);
    const refusedSelf = await h.call('POST', `/documents/${id}/approve`, { token: tok.deptmanager!, body: { version: ready.body.version } });
    expect(refusedSelf.status).toBe(403);
    const decided = await h.call('POST', `/documents/${id}/approve`, { token: tok.accountant!, body: { version: ready.body.version } });
    expect(decided.status, JSON.stringify(decided.body)).toBe(204);
    expect((await h.call('GET', `/documents/${id}`, { token: tok.deptmanager! })).body.status).toBe('APPROVED');
  }, 120_000);
});

describe('the cycle board says who holds a stage', () => {
  it('shows the role, then the named person a rule grants, and points at that rule', async () => {
    // The board used to show only the role, so a stage granted to one person by name looked like a
    // stage with no holder. The board now reports the same resolution the submit check uses, with the
    // step's own id, so its link opens the rule that grants it.
    const code = 'SGB';
    const { stepId } = await typeWithNobody(code);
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

    const cycles = await h.call('GET', '/admin/cycles', { token: tok.cfo! });
    const cycle = (cycles.body.items as { id: string; docTypeCode: string | null; nodes: { kind: string; stageGrant: { stepId: string; roleCode: string | null; personIds: string[]; personNames: string[] } | null }[] }[]).find(
      (c) => c.docTypeCode === code,
    );
    expect(cycle, JSON.stringify(cycles.body).slice(0, 400)).toBeTruthy();
    const stage = cycle!.nodes.find((n) => n.kind === 'approval')!;
    expect(stage.stageGrant).toBeTruthy();
    expect(stage.stageGrant!.stepId).toBe(stepId);
    expect(stage.stageGrant!.roleCode).toBe('purchasing_officer');
    expect(stage.stageGrant!.personIds).toContain(h.ids['accountant']);
    expect(stage.stageGrant!.personNames.join(' ')).toContain('Accountant');
  }, 120_000);
});

describe('a stage whose every holder a rule blocks', () => {
  it('says no possible holder can approve and names the rule, not that the position is unheld', async () => {
    const code = 'SGP';
    const { stepId } = await typeWithNobody(code);
    for (const who of ['accountant', 'deptmanager']) {
      const grant = await h.call('POST', '/rules', {
        token: tok.cfo!,
        body: { subject: { kind: 'person', userId: h.ids[who] }, action: 'documents.approve', resource: { kind: 'step', stepId }, effect: 'allow' },
      });
      expect(grant.status, JSON.stringify(grant.body)).toBe(201);
    }
    const hold = await h.call('POST', '/rules', {
      token: tok.cfo!,
      body: {
        subject: { kind: 'everyone' },
        action: 'documents.approve',
        resource: { kind: 'step', stepId },
        // A condition is what makes a rule about this paper: the engine lets a rule that reads the
        // paper beat the unconditioned grants it sits above.
        condition: { fact: 'paper.factory', op: 'eq', value: h.sites.F1 },
        effect: 'deny',
        note: 'The purchasing stage is on hold',
      },
    });
    expect(hold.status, JSON.stringify(hold.body)).toBe(201);

    const refused = await draftAndSubmit(code);
    expect(refused.submitted.status, JSON.stringify(refused.submitted.body)).toBe(422);
    const fields = refused.submitted.body.error.fields;
    expect(fields.step).toBe('no_holder');
    // Two people hold this stage and a rule turns both away, which is a different fix from
    // "nobody holds this position" and a different sentence on the screen.
    expect(fields.reason).toBe('holders_rule');
    expect(fields.rule).toContain('The purchasing stage is on hold');
    expect(fields.amount).toBeUndefined();
    expect(refused.submitted.body.error.message).toContain('The purchasing stage is on hold');
  }, 120_000);
});
