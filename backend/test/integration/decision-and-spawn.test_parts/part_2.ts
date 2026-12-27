import { describe, expect, it } from 'vitest';
import { makeType, step, saveCycle, draft, act, detail, attach, tokens, userId, h, stepRows } from './part_0.js';

describe('a stage that reaches nobody', () => {
  it('is refused when the paper is filed, not at the moment a decision is thrown away', async () => {
    const type = await makeType('BRQ', [
      step('dept_manager', 'creator_department_manager'),
      step('factory_manager', 'creator_factory_manager'),
      step('cfo', 'fixed_role'),
      step('purchasing_officer', 'fixed_role'),
    ]);
    await saveCycle(
      type.workflowId,
      [
        { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
        // The branch: over fifty thousand goes to the CFO, anything else to purchasing.
        { label: 'factory', role: 'factory_manager', config: { resolver: 'creator_factory_manager' }, condition: { field: 'amount', op: 'gt', value: '50000' } },
        { label: 'cfo', role: 'cfo', config: { resolver: 'fixed_role' } },
        { label: 'purchasing', role: 'purchasing_officer', config: { resolver: 'fixed_role' } },
      ],
      [
        { from: 'trigger', to: 'dept' },
        { from: 'dept', to: 'factory' },
        { from: 'factory', to: 'cfo', branch: 'true' },
        { from: 'factory', to: 'purchasing', branch: 'false' },
      ],
    );

    // Nobody holds purchasing_officer at this factory, so the side this paper takes cannot be decided.
    const small = await draft('BRQ', '1000.00');
    const refused = await act(small, 'employee', 'submit');
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields.step).toBe('no_holder');
    expect((await detail(small)).status).toBe('DRAFT');

    // The other side of the same branch is held, so a paper that takes it is accepted.
    const large = await draft('BRQ', '90000.00');
    expect((await act(large, 'employee', 'submit')).status).toBe(204);
    expect((await detail(large)).currentStep).toBe(1);
  });

  it('keeps the decision when the org changes under a paper, and takes it once the stage has a holder again', async () => {
    const id = await draft('PRQ', '12000.00');
    await attach(id, tokens.employee!);
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);
    expect((await detail(id)).currentStep).toBe(2);

    // The accounts manager leaves the factory: stage 3 now reaches nobody.
    const accountsManager = await userId('accountsmanager');
    await h.value.pool.query('DELETE FROM user_sites WHERE user_id = $1', [accountsManager]);
    const refused = await act(id, 'factorymanager', 'approve');
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields.step).toBe('no_holder');
    expect(refused.body.error.message).toContain('Stage 3');

    // Nothing was thrown away: the paper is still at stage 2, the stage is still open, undecided.
    const still = await detail(id);
    expect(still.status).toBe('IN_REVIEW');
    expect(still.currentStep).toBe(2);
    const open = (await stepRows(id)).find((r) => r.step_no === 2 && r.decided_at === null)!;
    expect(open).toBeTruthy();

    // With the holder back, the same decision goes through.
    await h.value.pool.query('INSERT INTO user_sites (user_id, site_id, is_default) VALUES ($1, $2, false)', [accountsManager, h.value.sites.F1]);
    expect((await act(id, 'factorymanager', 'approve')).status).toBe(204);
    expect((await detail(id)).currentStep).toBe(3);
    const decided = (await stepRows(id)).find((r) => r.step_no === 2)!;
    expect(decided.assignee_id).toBe(await userId('factorymanager'));
    expect(decided.decided_at).not.toBeNull();
  });
});

describe('a stage set to raise a paper', () => {
  it('refuses the decision, with the reason, when the type it names does not exist', async () => {
    const type = await makeType('SRQ', [
      step('dept_manager', 'creator_department_manager'),
      step('accounts_manager', 'fixed_role'),
    ]);
    await saveCycle(
      type.workflowId,
      [
        { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
        { label: 'accounts', role: 'accounts_manager', config: { resolver: 'fixed_role', spawns: [{ typeCode: 'ZZZ', required: false }] } },
      ],
      [
        { from: 'trigger', to: 'dept' },
        { from: 'dept', to: 'accounts' },
      ],
    );
    const id = await draft('SRQ', '500.00');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);

    const refused = await act(id, 'accountsmanager', 'approve');
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields.spawn).toBe('unknown_type');
    expect(refused.body.error.message).toContain('ZZZ');

    // The decision and the paper it should have raised are written together or not at all.
    const after = await detail(id);
    expect(after.currentStep).toBe(2);
    const links = await h.value.call('GET', `/documents/${id}/links`, { token: tokens.employee! });
    expect(links.body.children).toHaveLength(0);
    const open = (await stepRows(id)).find((r) => r.step_no === 2 && r.decided_at === null);
    expect(open).toBeTruthy();
  });
});
