import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A budget is a limit, not a report.
 *
 * These tests are written as enforcement: they say what the product must refuse, and they check that
 * the refusal left nothing behind and that the figures still add up afterwards. The arithmetic is not
 * the subject; what a person can and cannot do is.
 */

let h: Harness;
const tokens: Record<string, string> = {};
const YEAR = new Date().getFullYear();

interface Line {
  departmentId: string;
  departmentNameEn: string;
  docTypeId: string;
  typeCode: string;
  allocated: number;
  spent: number;
  consumed: number;
  remaining: number;
}

interface Document {
  id: string;
  status: string;
  number: string | null;
  currentStep: number | null;
  version: number;
  amount: string | null;
  actions?: Record<string, unknown>;
}

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager', 'deptmanager2', 'cfo', 'gm', 'treasuryofficer', 'accountsadmin']) {
    tokens[key] = await h.login(key);
  }
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const lines = async (): Promise<Line[]> => {
  const r = await h.call('GET', `/budgets?year=${YEAR}`, { token: tokens.cfo! });
  expect(r.status).toBe(200);
  return (r.body as { items: Line[] }).items;
};

const line = async (departmentId: string, typeCode: string): Promise<Line> => {
  const found = (await lines()).find((l) => l.departmentId === departmentId && l.typeCode === typeCode);
  if (!found) throw new Error(`no budget line for ${typeCode}`);
  return found;
};

/** What the papers already holding this line add up to: spent plus consumed. */
const held = (l: Line): number => Math.round((l.spent + l.consumed) * 100) / 100;

const setBudget = (l: Line, allocated: number) =>
  h.call('PUT', '/budgets', { token: tokens.cfo!, body: { departmentId: l.departmentId, docTypeId: l.docTypeId, fiscalYear: YEAR, allocated, currency: 'EGP' } });

const department = async (as: string): Promise<string> => {
  const me = await h.call('GET', '/me', { token: tokens[as]! });
  return (me.body as { departmentId: string }).departmentId;
};

const create = (as: string, typeCode: string, siteId: string, amount: string, payload: Record<string, unknown>) =>
  h.call('POST', '/documents', { token: tokens[as]!, body: { typeCode, siteId, summary: `Budget limit ${amount}`, amount, currency: 'EGP', payload } });

const doc = async (id: string, as = 'employee'): Promise<Document> => {
  const r = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  expect(r.status).toBe(200);
  return r.body as Document;
};

const act = async (id: string, as: string, action: string, body: Record<string, unknown> = {}) => {
  const d = await doc(id, as);
  return h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: d.version, ...body } });
};

const CDV = { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' };
const PCV = { payee: 'Site petty cash', purpose: 'Cleaning materials' };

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

    const over = await create('employee', 'CDV', h.sites.F1, '5000', CDV);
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

    const created = await create('employee2', 'PCV', h.sites.F2, '999999', PCV);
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
    const created = await create('employee2', 'PCV', h.sites.F2, '5000', PCV);
    const id = (created.body as { id: string }).id;
    expect((await act(id, 'employee2', 'submit')).status).toBe(204);
    const after = await line(d2, 'PCV');
    expect(after.consumed).toBe(999999 + 5000);
  });

  it('passes a paper that fits inside what is left, and the figures add up afterwards', async () => {
    const d1 = await department('employee');
    const before = await line(d1, 'CDV');
    expect((await setBudget(before, held(before) + 100_000)).status).toBe(204);

    const created = await create('employee', 'CDV', h.sites.F1, '1500', CDV);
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

    const created = await create('employee', 'CDV', h.sites.F1, '5000', CDV);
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

    const created = await create('employee', 'PCV', h.sites.F1, '6000', PCV);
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

  it('judges a changed amount again at approval', async () => {
    const d2 = await department('employee2');
    // Editing the content of a paper already in review is a controlled exception: the CFO grants it.
    const granted = await h.call('PUT', `/access/users/${h.ids.employee2!}/capabilities`, {
      token: tokens.cfo!,
      body: { overrides: [{ key: 'documents.editAfterSubmit', effect: 'allow', siteId: h.sites.F2 }] },
    });
    expect(granted.status, JSON.stringify(granted.body)).toBe(204);

    const before = await line(d2, 'CDV');
    expect((await setBudget(before, held(before) + 10_000)).status).toBe(204);
    const created = await create('employee2', 'CDV', h.sites.F2, '4000', CDV);
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = (created.body as { id: string }).id;
    expect((await act(id, 'employee2', 'submit')).status).toBe(204);

    const inReview = await doc(id, 'employee2');
    const raised = await h.call('PATCH', `/documents/${id}`, {
      token: tokens.employee2!,
      body: { version: inReview.version, summary: 'Budget limit 4000', amount: '20000', currency: 'EGP', payload: CDV },
    });
    expect(raised.status, JSON.stringify(raised.body)).toBe(204);

    const refused = await act(id, 'deptmanager2', 'approve');
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    expect((refused.body as { error: { fields: Record<string, string> } }).error.fields.amount).toBe('20000.00');
    const stuck = await doc(id, 'employee2');
    expect(stuck.status).toBe('IN_REVIEW');

    const lowered = await doc(id, 'employee2');
    const fixed = await h.call('PATCH', `/documents/${id}`, {
      token: tokens.employee2!,
      body: { version: lowered.version, summary: 'Budget limit 4000', amount: '4000', currency: 'EGP', payload: CDV },
    });
    expect(fixed.status, JSON.stringify(fixed.body)).toBe(204);
    expect((await act(id, 'deptmanager2', 'approve')).status).toBe(204);
  });

  it('refuses a 5,000 paper against a line with 100 left, and lets a paper inside the line through', async () => {
    // The pair the whole feature exists for, locked as one test: the paper that crosses the line is
    // refused and stays a draft, and the paper that fits is not just accepted at submit but decided
    // at its first stage, so the check never becomes a wall that stops ordinary work.
    const d1 = await department('employee');
    const before = await line(d1, 'PCV');
    expect((await setBudget(before, held(before) + 100)).status).toBe(204);

    const over = await create('employee', 'PCV', h.sites.F1, '5000', PCV);
    const overId = (over.body as { id: string }).id;
    const refused = await act(overId, 'employee', 'submit');
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    expect((refused.body as { error: { fields: Record<string, string> } }).error.fields.budget).toBe('over_budget');
    expect((await doc(overId)).status).toBe('DRAFT');

    const inside = await create('employee', 'PCV', h.sites.F1, '90', PCV);
    const insideId = (inside.body as { id: string }).id;
    expect((await act(insideId, 'employee', 'submit')).status).toBe(204);
    const submitted = await doc(insideId);
    expect(submitted.status).toBe('IN_REVIEW');
    const approved = await act(insideId, 'deptmanager', 'approve');
    expect(approved.status, JSON.stringify(approved.body)).toBe(204);
    expect((await doc(insideId)).currentStep).toBe((submitted.currentStep ?? 0) + 1);
  });

  it('refuses an amount the budget cannot be compared with, rather than passing it', async () => {
    const d1 = await department('employee');
    const before = await line(d1, 'CDV');
    expect((await setBudget(before, held(before) + 100_000)).status).toBe(204);

    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Another currency', amount: '10', currency: 'USD', payload: CDV },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = (created.body as { id: string }).id;
    const refused = await act(id, 'employee', 'submit');
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    expect((refused.body as { error: { fields: Record<string, string> } }).error.fields.budget).toBe('budget_currency');
    expect((await doc(id)).status).toBe('DRAFT');
  });

  it('releases what a cancelled paper held, and the whole report still adds up', async () => {
    const d2 = await department('employee2');
    const before = await line(d2, 'PCV');
    const open = (await h.call('GET', `/documents?type=PCV&scope=mine`, { token: tokens.employee2! })).body as { items: { id: string; status: string }[] };
    const pending = open.items.find((d) => d.status === 'IN_REVIEW');
    expect(pending).toBeTruthy();
    const released = Number((await doc(pending!.id, 'employee2')).amount);
    expect((await act(pending!.id, 'cfo', 'cancel', { reason: 'Budget limit test: released on purpose' })).status).toBe(204);
    const after = await line(d2, 'PCV');
    // A cancelled paper holds nothing, so the department gets that room back.
    expect(after.consumed).toBe(Math.round((held(before) - released) * 100) / 100);

    for (const l of await lines()) {
      expect(l.remaining, `${l.departmentNameEn} ${l.typeCode}`).toBe(Math.round((l.allocated - l.spent - l.consumed) * 100) / 100);
      expect(l.allocated).toBe(Math.round((l.spent + l.consumed + l.remaining) * 100) / 100);
    }
  });
});
