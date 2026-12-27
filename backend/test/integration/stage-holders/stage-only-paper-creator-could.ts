import { describe, expect, it } from 'vitest';
import { h, tok, typeWithNobody, draftAndSubmit, checked } from './who-can-hold-stage-route.js';

describe('a stage only the paper creator could hold', () => {
  it('is refused at submit, in words that say what to do about it', async () => {
    // A department manager who raises a paper for their own department is the resolved holder of the
    // first stage, and nobody may approve a paper they raised themselves: accepted, the paper would sit
    // in front of them forever with nothing on the screen saying why.
    const made = await h.value.call('POST', '/admin/document-types', {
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
    const me = await h.value.call('GET', '/me', { token: tok.deptmanager! });
    const accessGrant = await h.value.call('PUT', `/access/users/${(me.body as { id: string }).id}`, {
      token: tok.cfo!,
      body: { typeCodes: ['SGC'], siteIds: [h.value.sites.F1] },
    });
    expect(await checked(accessGrant, 204)).toBe(204);

    const created = await h.value.call('POST', '/documents', {
      token: tok.deptmanager!,
      body: { typeCode: 'SGC', siteId: h.value.sites.F1, summary: 'My own department', amount: '10.00', currency: 'EGP', payload: { purpose: 'own' } },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = created.body.id as string;
    const d = await h.value.call('GET', `/documents/${id}`, { token: tok.deptmanager! });
    const submitted = await h.value.call('POST', `/documents/${id}/submit`, { token: tok.deptmanager!, body: { version: d.body.version } });

    expect(submitted.status, JSON.stringify(submitted.body)).toBe(422);
    expect(submitted.body.error.fields.step).toBe('creator_is_only_holder');
    // The sentence names the dead end and the way out of it, not just that something is wrong.
    const message = String(submitted.body.error.message);
    expect(message).toContain('held only by you');
    expect(message).toContain('nobody can approve a paper they raised themselves');
    expect(message).toContain('Delegate');
    // Nothing was accepted: the paper is still a draft the person can act on.
    expect((await h.value.call('GET', `/documents/${id}`, { token: tok.deptmanager! })).body.status).toBe('DRAFT');

    const { rows } = await h.value.pool.query<{ id: string }>(
      'SELECT ws.id FROM workflow_steps ws JOIN document_types dt ON dt.workflow_id = ws.workflow_id WHERE dt.id = $1', [made.body.id],
    );
    const grant = await h.value.call('POST', '/rules', { token: tok.cfo!, body: {
      subject: { kind: 'person', userId: h.value.ids.accountant }, action: 'documents.approve',
      resource: { kind: 'step', stepId: rows[0]!.id }, effect: 'allow',
    } });
    expect(await checked(grant, 201), JSON.stringify(grant.body)).toBe(201);
    // The department manager is the creator. Nobody else can cover this route except the named person.
    const accepted = await h.value.call('POST', `/documents/${id}/submit`, { token: tok.deptmanager!, body: { version: d.body.version } });
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(204);
    const ready = await h.value.call('GET', `/documents/${id}`, { token: tok.accountant! });
    expect(ready.status, JSON.stringify(ready.body)).toBe(200);
    expect(ready.body.actions.approve).toBe(true);
    const refusedSelf = await h.value.call('POST', `/documents/${id}/approve`, { token: tok.deptmanager!, body: { version: ready.body.version } });
    expect(refusedSelf.status).toBe(403);
    const decided = await h.value.call('POST', `/documents/${id}/approve`, { token: tok.accountant!, body: { version: ready.body.version } });
    expect(decided.status, JSON.stringify(decided.body)).toBe(204);
    expect((await h.value.call('GET', `/documents/${id}`, { token: tok.deptmanager! })).body.status).toBe('APPROVED');
  }, 120_000);
});

describe('the cycle board says who holds a stage', () => {
  it('shows the role, then the named person a rule grants, and points at that rule', async () => {
    // The board used to show only the role, so a stage granted to one person by name looked like a
    // stage with no holder. The board now reports the same resolution the submit check uses, with the
    // step's own id, so its link opens the rule that grants it.
    const code = 'SGB';
    const { stepId } = await typeWithNobody(code);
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

    const cycles = await h.value.call('GET', '/admin/cycles', { token: tok.cfo! });
    const cycle = (cycles.body.items as { id: string; docTypeCode: string | null; nodes: { kind: string; stageGrant: { stepId: string; roleCode: string | null; personIds: string[]; personNames: string[] } | null }[] }[]).find(
      (c) => c.docTypeCode === code,
    );
    expect(cycle, JSON.stringify(cycles.body).slice(0, 400)).toBeTruthy();
    const stage = cycle!.nodes.find((n) => n.kind === 'approval')!;
    expect(stage.stageGrant).toBeTruthy();
    expect(stage.stageGrant!.stepId).toBe(stepId);
    expect(stage.stageGrant!.roleCode).toBe('purchasing_officer');
    expect(stage.stageGrant!.personIds).toContain(h.value.ids['accountant']);
    expect(stage.stageGrant!.personNames.join(' ')).toContain('Accountant');
  }, 120_000);
});

describe('a stage whose every holder a rule blocks', () => {
  it('says no possible holder can approve and names the rule, not that the position is unheld', async () => {
    const code = 'SGP';
    const { stepId } = await typeWithNobody(code);
    for (const who of ['accountant', 'deptmanager']) {
      const grant = await h.value.call('POST', '/rules', {
        token: tok.cfo!,
        body: { subject: { kind: 'person', userId: h.value.ids[who] }, action: 'documents.approve', resource: { kind: 'step', stepId }, effect: 'allow' },
      });
      expect(await checked(grant, 201), JSON.stringify(grant.body)).toBe(201);
    }
    const hold = await h.value.call('POST', '/rules', {
      token: tok.cfo!,
      body: {
        subject: { kind: 'everyone' },
        action: 'documents.approve',
        resource: { kind: 'step', stepId },
        // A condition is what makes a rule about this paper: the engine lets a rule that reads the
        // paper beat the unconditioned grants it sits above.
        condition: { fact: 'paper.factory', op: 'eq', value: h.value.sites.F1 },
        effect: 'deny',
        note: 'The purchasing stage is on hold',
      },
    });
    expect(await checked(hold, 201), JSON.stringify(hold.body)).toBe(201);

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
