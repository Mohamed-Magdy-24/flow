import { describe, expect, it } from 'vitest';
import { makeType, step, saveCycle, draft, attach, tokens, act, detail, h, stepRows, userId } from './part_0.js';

describe('a returned, edited and resubmitted paper', () => {
  it('is decided by every remaining stage, records who decided and when, and raises its child paper', async () => {
    const type = await makeType('PRQ', [
      step('dept_manager', 'creator_department_manager'),
      step('factory_manager', 'creator_factory_manager'),
      step('accounts_manager', 'fixed_role'),
      step('accountant', 'fixed_role'),
    ], { minAttachments: 1 });
    const cycle = await saveCycle(
      type.workflowId,
      [
        { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
        { label: 'factory', role: 'factory_manager', config: { resolver: 'creator_factory_manager' } },
        // The stage that raises the voucher: the panel sets the type code, the engine reads it.
        { label: 'accounts', role: 'accounts_manager', config: { resolver: 'fixed_role', spawns: [{ typeCode: 'PCV', required: true }] } },
        { label: 'accounting', role: 'accountant', config: { resolver: 'fixed_role' } },
      ],
      [
        { from: 'trigger', to: 'dept' },
        { from: 'dept', to: 'factory' },
        { from: 'factory', to: 'accounts' },
        { from: 'accounts', to: 'accounting' },
      ],
    );
    expect(cycle.nodes.map((n) => [n.label, n.stepNo])).toEqual([
      ['Paper raised', null],
      ['dept', 1],
      ['factory', 2],
      ['accounts', 3],
      ['accounting', 4],
    ]);

    const id = await draft('PRQ', '12000.00');
    await attach(id, tokens.employee!);
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    const submitted = await detail(id);
    const number = submitted.number as string;
    expect(number).toMatch(/^PRQ-BNF-\d{4}-\d{5}$/);

    const returned = await act(id, 'deptmanager', 'return', { comment: 'Attach the dated quotation, please' });
    expect(returned.status, JSON.stringify(returned.body)).toBe(204);
    expect((await detail(id)).status).toBe('RETURNED');

    const cur = await detail(id);
    const edited = await h.value.call('PATCH', `/documents/${id}`, {
      token: tokens.employee!,
      body: { version: cur.version, summary: 'Stationery for the finance office, dated quote', amount: '12000.00', currency: 'EGP', payload: { item: 'Stationery, dated quote' } },
    });
    expect(edited.status).toBe(204);
    expect((await act(id, 'employee', 'submit')).status).toBe(204);

    const resubmitted = await detail(id);
    expect(resubmitted.status).toBe('IN_REVIEW');
    expect(resubmitted.currentStep).toBe(1);
    expect(resubmitted.revision).toBe(2);
    expect(resubmitted.number).toBe(number);

    // Every remaining stage, in order, with the person the cycle names for it.
    const chain: [string, number][] = [
      ['deptmanager', 2],
      ['factorymanager', 3],
      ['accountsmanager', 4],
      ['accountant', 0],
    ];
    for (const [who, nextStep] of chain) {
      const before = await detail(id, who);
      expect(before.actions.approve, `${who} can approve at stage ${before.currentStep}`).toBe(true);
      const approved = await act(id, who, 'approve');
      expect(approved.status, `${who}: ${JSON.stringify(approved.body)}`).toBe(204);
      const after = await detail(id, who);
      if (nextStep === 0) {
        expect(after.status).toBe('APPROVED');
        expect(after.currentStep).toBeNull();
      } else {
        expect(after.status).toBe('IN_REVIEW');
        expect(after.currentStep).toBe(nextStep);
      }
      expect(after.revision).toBe(2);
      expect(after.number).toBe(number);
    }

    // The decision rows carry the real holder and the moment the decision was given.
    const rows = await stepRows(id);
    const decided = rows.filter((r) => r.revision === 2 && r.decision !== null);
    expect(decided.map((r) => r.step_no)).toEqual([1, 2, 3, 4]);
    for (const [who, stage] of [['deptmanager', 1], ['factorymanager', 2], ['accountsmanager', 3], ['accountant', 4]] as [string, number][]) {
      const row = decided.find((r) => r.step_no === stage)!;
      expect(row.assignee_id).toBe(await userId(who));
      expect(row.decided_at).not.toBeNull();
      expect(row.decision).toBe('approved');
    }
    expect(rows.filter((r) => r.revision === 2 && r.decided_at === null)).toHaveLength(0);

    // The child the accounts stage raises exists as its own paper: its own number, its own type, its link.
    // Paper-flow visibility: the employee who raised the parent is not granted the PCV, so the
    // child is hidden from them; the accountant who holds it sees the link.
    const hidden = await h.value.call('GET', `/documents/${id}/links`, { token: tokens.employee! });
    expect(hidden.body.children).toHaveLength(0);
    const links = await h.value.call('GET', `/documents/${id}/links`, { token: tokens.accountant! });
    expect(links.body.children).toHaveLength(1);
    const childId = links.body.children[0].childId as string;
    const child = (await h.value.pool.query('SELECT d.number, d.status, d.summary, t.code FROM documents d JOIN document_types t ON t.id = d.doc_type_id WHERE d.id = $1', [childId])).rows[0];
    expect(child.code).toBe('PCV');
    expect(child.number).toMatch(/^PCV-BNF-\d{4}-\d{5}$/);
    expect(child.status).toBe('DRAFT');
    const link = (await h.value.pool.query('SELECT node_id, required, created_by FROM document_links WHERE parent_document_id = $1 AND child_document_id = $2', [id, childId])).rows[0];
    expect(link.node_id).toBeTruthy();
    expect(link.required).toBe(true);
    expect(link.created_by).toBe(await userId('accountsmanager'));
    const spawned = (await h.value.pool.query("SELECT after FROM audit_log WHERE entity = 'document' AND entity_id = $1 AND action = 'spawned_from_parent'", [childId])).rows[0];
    expect(spawned.after.number).toBe(child.number);
  });

  it('refuses a batch where nothing could be decided, with the reason the screen shows', async () => {
    const id = await draft('PRQ', '12000.00');
    await attach(id, tokens.employee!);
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    // The accountant does not hold stage 1, so this batch decides nothing.
    const version = (await detail(id, 'accountant')).version as number;
    const bulk = await h.value.call('POST', '/documents/bulk-approve', {
      token: tokens.accountant!,
      body: { items: [{ id, version }] },
    });
    expect(bulk.status).toBe(422);
    expect(bulk.body.error.code).toBe('validation_failed');
    expect(bulk.body.error.fields.step).toBeTruthy();
    expect(bulk.body.results[0].ok).toBe(false);
    expect(bulk.body.results[0].code).toBe('forbidden');
    const after = await detail(id);
    expect(after.currentStep).toBe(1);
    expect(after.status).toBe('IN_REVIEW');
  });
});
