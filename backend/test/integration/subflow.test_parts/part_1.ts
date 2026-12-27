import { describe, expect, it } from 'vitest';
import { makeType, step, saveCycle, draft, act, detail, childOf, h, tokens, saveCycleRaw } from './part_0.js';
import type { Card } from './part_0.js';

describe('a subflow stage invoking another paper type', () => {
  it('waits on the linked paper, then takes the true side when it completes', async () => {
    await makeType('VCH', [step('dept_manager', 'creator_department_manager')]);
    const parent = await makeType('PRX', [
      step('dept_manager', 'creator_department_manager'),
      step('accountant', 'fixed_role'),
      step('accounts_manager', 'fixed_role'),
    ]);
    const cycle = await saveCycle(
      parent.workflowId,
      [
        { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
        { label: 'voucher', kind: 'subflow', config: { subflowTypeCode: 'VCH' } },
        { label: 'accounting', role: 'accountant', config: { resolver: 'fixed_role' } },
        { label: 'accounts', role: 'accounts_manager', config: { resolver: 'fixed_role' } },
      ],
      [
        { from: 'trigger', to: 'dept' },
        { from: 'dept', to: 'voucher' },
        { from: 'voucher', to: 'accounting', branch: 'true' },
        { from: 'voucher', to: 'accounts', branch: 'false' },
      ],
    );
    const stepOf = (label: string) => cycle.nodes.find((n) => n.label === label)?.stepNo;
    expect(stepOf('voucher')).toBe(2);

    const id = await draft('PRX');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);

    // The parent waits at the subflow stage and the linked voucher exists as the writer's draft,
    // carrying the shared field and the amount, with its own number.
    const waiting = await detail(id);
    expect(waiting.status).toBe('IN_REVIEW');
    expect(waiting.currentStep).toBe(stepOf('voucher'));
    const link = await childOf(id);
    expect(link.childTypeCode).toBe('VCH');
    expect(link.kind).toBe('subflow');
    expect(link.resolvedBranch).toBeNull();
    const child = await detail(link.childId);
    expect(child.status).toBe('DRAFT');
    expect(child.number).toMatch(/^VCH-BNF-\d{4}-\d{5}$/);
    expect(child.payload.item).toBe('Stationery');
    expect(Number(child.amount)).toBe(12000);

    // Nobody decides the waiting stage itself, not even the CFO.
    const refused = await h.value.call('POST', `/documents/${id}/approve`, {
      token: tokens.cfo!,
      body: { version: waiting.version },
    });
    expect(refused.status).toBe(409);
    expect(refused.body.error.fields.step).toBe('subflow_waiting');
    expect(waiting.actions.approve).toBe(false);

    // The child runs its own cycle: the waiting parent does not hold it back.
    expect((await act(link.childId, 'employee', 'submit')).status).toBe(204);
    expect((await act(link.childId, 'deptmanager', 'approve')).status).toBe(204);
    expect((await detail(link.childId)).status).toBe('APPROVED');

    // Completion routes the parent down the true side, to accounting, never to accounts.
    const released = await detail(id);
    expect(released.status).toBe('IN_REVIEW');
    expect(released.currentStep).toBe(stepOf('accounting'));
    expect((await childOf(id)).resolvedBranch).toBe('true');
    const handover = (await h.value.pool.query('SELECT kind FROM handover_log WHERE document_id = $1 ORDER BY handed_over_at, kind', [id])).rows.map((r) => r.kind);
    expect(handover).toContain('subflow_start');
    expect(handover).toContain('subflow_true');
    const audit = (await h.value.pool.query("SELECT action FROM audit_log WHERE entity = 'document' AND entity_id = $1", [id])).rows.map((r) => r.action);
    expect(audit).toContain('subflow_started');
    expect(audit).toContain('subflow_resolved');

    expect((await act(id, 'accountant', 'approve')).status).toBe(204);
    expect((await detail(id)).status).toBe('APPROVED');
  });

  it('takes the false side when the linked paper is returned', async () => {
    const id = await draft('PRX');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);
    const link = await childOf(id);
    expect((await act(link.childId, 'employee', 'submit')).status).toBe(204);
    const returned = await act(link.childId, 'deptmanager', 'return', { comment: 'Attach the dated quotation, please' });
    expect(returned.status, JSON.stringify(returned.body)).toBe(204);
    expect((await detail(link.childId)).status).toBe('RETURNED');

    const released = await detail(id);
    expect(released.status).toBe('IN_REVIEW');
    // False side: accounts manager, the stage after accounting in numbering.
    expect(released.currentStep).toBe(4);
    expect((await childOf(id)).resolvedBranch).toBe('false');
    expect((await act(id, 'accountsmanager', 'approve')).status).toBe(204);
    expect((await detail(id)).status).toBe('APPROVED');
  });

  it('takes the false side when the linked paper is withdrawn before it runs', async () => {
    const id = await draft('PRX');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);
    const link = await childOf(id);
    expect((await act(link.childId, 'employee', 'withdraw')).status).toBe(204);
    const released = await detail(id);
    expect(released.currentStep).toBe(4);
    expect((await childOf(id)).resolvedBranch).toBe('false');
  });

  it('refuses a subflow that invokes its own type, an unknown type, or a loop of types', async () => {
    const types = await h.value.call('GET', '/admin/document-types', { token: tokens.cfo! });
    const prx = types.body.items.find((t: { code: string }) => t.code === 'PRX').workflowId as string;
    const cards = (code: string): Card[] => [
      { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
      { label: 'invoke', kind: 'subflow', config: { subflowTypeCode: code } },
      { label: 'accounting', role: 'accountant', config: { resolver: 'fixed_role' } },
    ];
    const edges = [
      { from: 'trigger', to: 'dept' },
      { from: 'dept', to: 'invoke' },
      { from: 'invoke', to: 'accounting', branch: 'true' as const },
      { from: 'invoke', to: 'accounting', branch: 'false' as const },
    ];
    const self = await saveCycleRaw(prx, cards('PRX'), edges);
    expect(self.status).toBe(422);
    expect(self.body.error.fields.subflow).toBe('self_reference');
    const unknown = await saveCycleRaw(prx, cards('ZZZ'), edges);
    expect(unknown.status).toBe(422);
    expect(unknown.body.error.fields.subflow).toBe('unknown_type');

    const a = await makeType('CYA', [step('dept_manager', 'creator_department_manager')]);
    const b = await makeType('CYB', [step('dept_manager', 'creator_department_manager')]);
    await saveCycle(a.workflowId, cards('CYB'), edges);
    const loop = await saveCycleRaw(b.workflowId, cards('CYA'), edges);
    expect(loop.status).toBe(422);
    expect(loop.body.error.fields.subflow).toBe('cycle');
    expect(loop.body.error.message).toContain('CYA');
  });
});
