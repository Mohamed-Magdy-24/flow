import { describe, expect, it } from 'vitest';
import { department, line, held, setBudget, create, h, CDV, act, doc, PCV } from './part_0.js';

describe('a department budget is a limit', () => {
it('sets the first ceiling on an installation with no papers, and refuses a paper that would cross it', async () => {
    // The main use of a budget: a finance manager sets the ceilings for the year before anybody has
    // spent anything. Nothing has an amount on a fresh installation, so this is the first line of the
    // year, and the ceiling it sets has to bite on the first paper that crosses it.
    const d1 = await department('employee');
    const fresh = await line(d1, 'CDV');
    expect(fresh.allocated).toBe(0);
    expect(held(fresh)).toBe(0);
    expect((await setBudget(fresh, 100)).status).toBe(204);

    const over = await create('employee', 'CDV', h.value.sites.F1, '5000', CDV);
    const id = (over.body as { id: string }).id;
    const refused = await act(id, 'employee', 'submit');
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    expect((refused.body as { error: { fields: Record<string, string> } }).error.fields.budget).toBe('over_budget');
    expect((await doc(id)).status).toBe('DRAFT');

    const after = await line(d1, 'CDV');
    expect(after.allocated).toBe(100);
    expect(after.consumed).toBe(0);
    expect(after.remaining).toBe(100);
  });
it('passes a paper when the department has no budget for the period at all', async () => {
    const d2 = await department('employee2');
    const before = await line(d2, 'PCV');
    // No line has been set for this department and type: nothing is set aside, so nothing is refused.
    expect(before.allocated).toBe(0);

    const created = await create('employee2', 'PCV', h.value.sites.F2, '999999', PCV);
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = (created.body as { id: string }).id;
    expect((await act(id, 'employee2', 'submit')).status).toBe(204);

    const after = await line(d2, 'PCV');
    expect(after.consumed).toBe(999999);
    expect(after.remaining).toBe(-999999);
  });
it('does not treat an allocation of nothing as a limit either', async () => {
    const d2 = await department('employee2');
    const current = await line(d2, 'PCV');
    // Zero is what the screen calls "not set", so it refuses nothing. The line already holds a paper,
    // so setting it to zero must still let a further paper through.
    expect((await setBudget(current, 0)).status).toBe(204);
    const created = await create('employee2', 'PCV', h.value.sites.F2, '5000', PCV);
    const id = (created.body as { id: string }).id;
    expect((await act(id, 'employee2', 'submit')).status).toBe(204);
    const after = await line(d2, 'PCV');
    expect(after.consumed).toBe(999999 + 5000);
  });
it('passes a paper that fits inside what is left, and the figures add up afterwards', async () => {
    const d1 = await department('employee');
    const before = await line(d1, 'CDV');
    expect((await setBudget(before, held(before) + 100_000)).status).toBe(204);

    const created = await create('employee', 'CDV', h.value.sites.F1, '1500', CDV);
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = (created.body as { id: string }).id;
    expect((await act(id, 'employee', 'submit')).status).toBe(204);

    const after = await line(d1, 'CDV');
    expect(after.allocated).toBe(held(before) + 100_000);
    expect(after.consumed).toBe(held(before) + 1500);
    expect(after.remaining).toBe(100_000 - 1500);
    // Allocated, spent, consumed and remaining are one reading of the same papers, never four numbers.
    expect(after.allocated).toBe(Math.round((after.spent + after.consumed + after.remaining) * 100) / 100);
  });
it('refuses a paper that would cross the limit at submit, and leaves nothing behind', async () => {
    const d1 = await department('employee');
    const before = await line(d1, 'CDV');
    expect((await setBudget(before, held(before) + 100)).status).toBe(204);

    const created = await create('employee', 'CDV', h.value.sites.F1, '5000', CDV);
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = (created.body as { id: string }).id;

    const refused = await act(id, 'employee', 'submit');
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    const error = (refused.body as { error: { code: string; message: string; fields: Record<string, string> } }).error;
    expect(error.code).toBe('validation_failed');
    // The refusal a person can act on: which budget, what it had left, what the paper asked for.
    expect(error.fields.budget).toBe('over_budget');
    expect(error.fields.remaining).toBe('100.00');
    expect(error.fields.amount).toBe('5000.00');
    expect(error.fields.currency).toBe('EGP');
    expect(error.fields.budgetType).toBe('CDV');
    expect(error.message).toContain('CDV');
    expect(error.message).toContain('100.00');

    // No submitted paper, no number, and nothing charged to the department.
    const after = await doc(id);
    expect(after.status).toBe('DRAFT');
    expect(after.number).toBeNull();
    const afterLine = await line(d1, 'CDV');
    expect(afterLine.consumed).toBe(held(before));
    expect(afterLine.remaining).toBe(100);
  });
it('refuses an approval that would cross the limit, and leaves the paper where it was', async () => {
    const d1 = await department('employee');
    const before = await line(d1, 'PCV');
    expect((await setBudget(before, held(before) + 10_000)).status).toBe(204);

    const created = await create('employee', 'PCV', h.value.sites.F1, '6000', PCV);
    const id = (created.body as { id: string }).id;
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    const submitted = await doc(id);
    expect(submitted.status).toBe('IN_REVIEW');

    // The budget moves under a paper already in its cycle: the same reading of the line decides again.
    const lowered = await line(d1, 'PCV');
    expect((await setBudget(lowered, held(before) + 1000)).status).toBe(204);

    const refused = await act(id, 'deptmanager', 'approve');
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    expect((refused.body as { error: { fields: Record<string, string> } }).error.fields.budget).toBe('over_budget');

    const after = await doc(id);
    expect(after.status).toBe('IN_REVIEW');
    expect(after.currentStep).toBe(submitted.currentStep);
    expect(after.version).toBe(submitted.version);
    const afterLine = await line(d1, 'PCV');
    expect(afterLine.consumed).toBe(held(before) + 6000);
    expect(afterLine.spent).toBe(lowered.spent);

    // An exception is made by changing the budget, and then the same approval goes through.
    expect((await setBudget(afterLine, held(before) + 10_000)).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);
    expect((await doc(id)).currentStep).toBe(submitted.currentStep === null ? null : submitted.currentStep + 1);
  });
});
