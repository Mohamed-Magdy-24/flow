import { describe, expect, it } from 'vitest';
import { department, h, tokens, line, setBudget, held, create, CDV, act, doc, PCV, lines } from './setup.js';

describe('a department budget is a limit', () => {
it('judges a changed amount again at approval', async () => {
    const d2 = await department('employee2');
    // Editing the content of a paper already in review is a controlled exception: the CFO grants it.
    const granted = await h.value.call('PUT', `/access/users/${h.value.ids.employee2!}/capabilities`, {
      token: tokens.cfo!,
      body: { overrides: [{ key: 'documents.editAfterSubmit', effect: 'allow', siteId: h.value.sites.F2 }] },
    });
    expect(granted.status, JSON.stringify(granted.body)).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${granted.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);

    const before = await line(d2, 'CDV');
    expect((await setBudget(before, held(before) + 10_000)).status).toBe(204);
    const created = await create('employee2', 'CDV', h.value.sites.F2, '4000', CDV);
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = (created.body as { id: string }).id;
    expect((await act(id, 'employee2', 'submit')).status).toBe(204);

    const inReview = await doc(id, 'employee2');
    const raised = await h.value.call('PATCH', `/documents/${id}`, {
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
    const fixed = await h.value.call('PATCH', `/documents/${id}`, {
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

    const over = await create('employee', 'PCV', h.value.sites.F1, '5000', PCV);
    const overId = (over.body as { id: string }).id;
    const refused = await act(overId, 'employee', 'submit');
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    expect((refused.body as { error: { fields: Record<string, string> } }).error.fields.budget).toBe('over_budget');
    expect((await doc(overId)).status).toBe('DRAFT');

    const inside = await create('employee', 'PCV', h.value.sites.F1, '90', PCV);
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

    const created = await h.value.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.value.sites.F1, summary: 'Another currency', amount: '10', currency: 'USD', payload: CDV },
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
    const open = (await h.value.call('GET', `/documents?type=PCV&scope=mine`, { token: tokens.employee2! })).body as { items: { id: string; status: string }[] };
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
