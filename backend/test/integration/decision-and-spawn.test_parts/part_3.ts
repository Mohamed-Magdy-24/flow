import { describe, expect, it } from 'vitest';
import { makeType, step, saveCycle, draft, act, detail, stepRows, h, tokens } from './part_0.js';

describe('a true/false condition stage', () => {
  it('sends each paper down only the side its values choose, to the end of that side', async () => {
    const type = await makeType('CRQ', [
      step('dept_manager', 'creator_department_manager'),
      step('factory_manager', 'creator_factory_manager'),
      step('cfo', 'fixed_role'),
      step('accountant', 'fixed_role'),
    ]);
    const cycle = await saveCycle(
      type.workflowId,
      [
        { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
        { label: 'factory', role: 'factory_manager', config: { resolver: 'creator_factory_manager' }, condition: { field: 'amount', op: 'gt', value: '50000' } },
        { label: 'cfo', role: 'cfo', config: { resolver: 'fixed_role' } },
        { label: 'accountant', role: 'accountant', config: { resolver: 'fixed_role' } },
      ],
      [
        { from: 'trigger', to: 'dept' },
        { from: 'dept', to: 'factory' },
        { from: 'factory', to: 'cfo', branch: 'true' },
        { from: 'factory', to: 'accountant', branch: 'false' },
      ],
    );
    const stepOf = (label: string) => cycle.nodes.find((n) => n.label === label)?.stepNo;

    // Over the limit: true side to the CFO, and approving there ends the cycle — the paper is
    // never sent through the accountant stage on the false side.
    const large = await draft('CRQ', '90000.00');
    expect((await act(large, 'employee', 'submit')).status).toBe(204);
    expect((await act(large, 'deptmanager', 'approve')).status).toBe(204);
    expect((await act(large, 'factorymanager', 'approve')).status).toBe(204);
    expect((await detail(large)).currentStep).toBe(stepOf('cfo'));
    expect((await act(large, 'cfo', 'approve')).status).toBe(204);
    expect((await detail(large)).status).toBe('APPROVED');
    expect((await stepRows(large)).map((r) => r.step_no)).not.toContain(stepOf('accountant'));

    // Under the limit: false side to the accountant, and approving there ends the cycle.
    const small = await draft('CRQ', '1000.00');
    expect((await act(small, 'employee', 'submit')).status).toBe(204);
    expect((await act(small, 'deptmanager', 'approve')).status).toBe(204);
    expect((await act(small, 'factorymanager', 'approve')).status).toBe(204);
    expect((await detail(small)).currentStep).toBe(stepOf('accountant'));
    expect((await act(small, 'accountant', 'approve')).status).toBe(204);
    expect((await detail(small)).status).toBe('APPROVED');
    expect((await stepRows(small)).map((r) => r.step_no)).not.toContain(stepOf('cfo'));
  });

  it('refuses to save a condition stage whose false side is not connected', async () => {
    const types = await h.value.call('GET', '/admin/document-types', { token: tokens.cfo! });
    const workflowId = types.body.items.find((t: { code: string }) => t.code === 'CRQ').workflowId as string;
    const nodes = [
      { id: 'trigger', kind: 'trigger', label: 'Paper raised', icon: 'send', posX: 40, posY: 40, ownerKind: 'none', ownerRole: null, stepNo: null, config: {}, condition: null },
      { id: 'factory', kind: 'approval', label: 'factory', icon: 'check', posX: 340, posY: 40, ownerKind: 'role', ownerRole: 'factory_manager', stepNo: null, config: {}, condition: { field: 'amount', op: 'gt', value: '50000' } },
      { id: 'cfo', kind: 'approval', label: 'cfo', icon: 'check', posX: 660, posY: 40, ownerKind: 'role', ownerRole: 'cfo', stepNo: null, config: {}, condition: null },
    ];
    const r = await h.value.call('PUT', `/admin/cycles/${workflowId}`, {
      token: tokens.cfo!,
      body: { nodes, edges: [{ from: 'trigger', to: 'factory', branch: null }, { from: 'factory', to: 'cfo', branch: 'true' }] },
    });
    expect(r.status).toBe(422);
    expect(r.body.error.fields.branch).toBe('invalid_route');
  });
});
