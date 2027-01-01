import { describe, expect, it } from 'vitest';
import { makeType, step, saveCycle, draft, act, detail, tokens, h } from './decision-and-spawn/setup.js';

async function notices(token: string) {
  const list = await h.value.call('GET', '/notifications?limit=50', { token });
  return (list.body as { items: { event: string; documentId: string | null; payload: { code?: string; comment?: string } }[] }).items;
}

/**
 * His cycle cases: "Any problem mid-cycle: the notification names the problem and its cause. Never
 * silence, never a generic error." A refusal about the paper's own content reaches the person who raised
 * it, with the sentence the person who tried the action saw.
 */
describe('a problem on a paper mid-cycle reaches its creator', () => {
  it('tells the creator when a stage could not be approved for want of a signature', async () => {
    const type = await makeType('SGN', [
      step('dept_manager', 'creator_department_manager', { requiresSignature: true }),
      step('factory_manager', 'creator_factory_manager'),
    ]);
    await saveCycle(type.workflowId, [
      { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
      { label: 'factory', role: 'factory_manager', config: { resolver: 'creator_factory_manager' } },
    ], [{ from: 'trigger', to: 'dept' }, { from: 'dept', to: 'factory' }]);
    const id = await draft('SGN', '4000.00');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    const before = (await notices(tokens.employee!)).length;
    // The manager holds no signature on his account, so the stage refuses the approval.
    const refused = await act(id, 'deptmanager', 'approve');
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    const after = await notices(tokens.employee!);
    const problem = after.slice(0, after.length - before).find((item) => item.event === 'paper_problem' && item.documentId === id);
    expect(problem).toBeTruthy();
    expect(problem!.payload.code).toBe('required');
    expect(problem!.payload.comment).toContain('signature');
    // The paper itself did not move.
    expect((await detail(id)).currentStep).toBe(1);
  });

  it('tells nobody when the refusal is not about the paper', async () => {
    const type = await makeType('PRB', [step('dept_manager', 'creator_department_manager')]);
    await saveCycle(type.workflowId, [{ label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } }],
      [{ from: 'trigger', to: 'dept' }]);
    const id = await draft('PRB', '1500.00');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    const before = (await notices(tokens.employee!)).length;
    // Someone with no seat on this stage tries to decide it: a permission refusal, not a paper problem.
    const refused = await act(id, 'employee', 'approve');
    expect([403, 422]).toContain(refused.status);
    expect((await notices(tokens.employee!)).length).toBe(before);
  });

  it('tells nobody when the action succeeds', async () => {
    const type = await makeType('OKP', [step('dept_manager', 'creator_department_manager')]);
    await saveCycle(type.workflowId, [{ label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } }],
      [{ from: 'trigger', to: 'dept' }]);
    const id = await draft('OKP', '900.00');
    const before = (await notices(tokens.employee!)).length;
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    const after = await notices(tokens.employee!);
    expect(after.some((item) => item.event === 'paper_problem' && item.documentId === id)).toBe(false);
    expect((await detail(id)).status).toBe('IN_REVIEW');
    expect(before).toBeGreaterThanOrEqual(0);
  });
});
