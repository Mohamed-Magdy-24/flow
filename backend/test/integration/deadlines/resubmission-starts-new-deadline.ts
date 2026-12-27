import { describe, expect, it } from 'vitest';
import { createType, stepOf, grantEmployee, submitted, act, h, deadlinesOf, hoursBetween, detailAs, notificationsFor, tokens } from './return-comes-back-deadline.js';

describe('a resubmission starts a new deadline', () => {
  it('closes the return deadline it met and opens a stage deadline for the new cycle', async () => {
    await createType('DLND', [stepOf('dept_manager'), stepOf('factory_manager')]);
    await grantEmployee();
    const id = await submitted('DLND');
    expect((await act(id, 'deptmanager', 'return', { comment: 'The supplier name is missing' })).status).toBe(204);

    // Age the return deadline so the renewed one is unmistakably a different instant.
    await h.value.pool.query(`UPDATE document_deadlines SET due_at = due_at - interval '10 hour' WHERE document_id = $1`, [id]);
    const returned = (await deadlinesOf(id)).find((r) => r.kind === 'resubmit')!;

    expect((await act(id, 'employee', 'submit')).status).toBe(204);

    const rows = await deadlinesOf(id);
    const old = rows.find((r) => r.kind === 'resubmit')!;
    const opened = rows.find((r) => r.kind === 'step' && r.closed_at === null)!;
    expect(old.outcome).toBe('met');
    expect(old.closed_at).not.toBeNull();
    expect(opened.revision).toBe(2);
    expect(opened.step_no).toBe(1);
    expect(opened.closed_at).toBeNull();
    // The new cycle's stage deadline is counted from now, not carried over from the return.
    expect(new Date(opened.due_at).toISOString()).not.toBe(new Date(returned.due_at).toISOString());
    expect(hoursBetween(opened.due_at, new Date())).toBeGreaterThanOrEqual(23);

    const detail = await detailAs(id, 'employee');
    expect(detail.revision).toBe(2);
    expect(detail.deadline.kind).toBe('step');
    expect(detail.deadline.dueAt).toBe(new Date(opened.due_at).toISOString());

    // The stage the paper now waits on is told its own date, in the notice that goes with the new cycle.
    const waiting = (await notificationsFor(h.value.ids.deptmanager!, 'awaiting_action', id)).at(-1);
    expect(waiting?.dueAt).toBe(new Date(opened.due_at).toISOString());
  });

  it('closes a stage deadline when the stage is decided, and opens the next stage its own', async () => {
    await createType('DLNE', [stepOf('dept_manager'), stepOf('factory_manager')]);
    await grantEmployee();
    const id = await submitted('DLNE');
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);

    const rows = await deadlinesOf(id);
    const first = rows.find((r) => r.kind === 'step' && r.step_no === 1)!;
    const second = rows.find((r) => r.kind === 'step' && r.step_no === 2)!;
    expect(first.outcome).toBe('met');
    expect(second.closed_at).toBeNull();
    expect(new Date(second.due_at).getTime()).toBeGreaterThanOrEqual(new Date(first.due_at).getTime());
  });

  it('stops every clock on a paper that is withdrawn', async () => {
    await createType('DLNF', [stepOf('dept_manager'), stepOf('factory_manager')]);
    await grantEmployee();
    const id = await submitted('DLNF');
    // A paper in review cannot be withdrawn; one that came back to its writer can.
    expect((await act(id, 'employee', 'withdraw')).status).toBe(409);
    expect((await act(id, 'deptmanager', 'return', { comment: 'The quantity does not match the order' })).status).toBe(204);
    expect((await act(id, 'employee', 'withdraw')).status).toBe(204);
    const rows = await deadlinesOf(id);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.closed_at !== null)).toBe(true);
    expect(rows.find((r) => r.kind === 'resubmit')!.outcome).toBe('superseded');
    expect((await detailAs(id, 'cfo')).deadline).toBeNull();
  });
});

describe('the deadline sweep', () => {
  it('reminds once inside the window, reports lateness once after it, and never repeats either', async () => {
    await createType('DLNG', [stepOf('dept_manager'), stepOf('factory_manager')]);
    await grantEmployee();
    const id = await submitted('DLNG');
    expect((await act(id, 'deptmanager', 'return', { comment: 'The delivery date is missing' })).status).toBe(204);

    // Far from the date: nothing to say.
    expect((await h.value.services.deadlines.sweep()).reminded + (await h.value.services.deadlines.sweep()).overdue).toBe(0);
    expect(await notificationsFor(h.value.ids.employee!, 'resubmit_due_soon', id)).toHaveLength(0);

    // Inside the reminder window.
    await h.value.pool.query(`UPDATE document_deadlines SET due_at = now() + interval '1 hour' WHERE document_id = $1`, [id]);
    expect((await h.value.services.deadlines.sweep()).reminded).toBe(1);
    const reminded = await notificationsFor(h.value.ids.employee!, 'resubmit_due_soon', id);
    expect(reminded).toHaveLength(1);
    expect(reminded[0]!.kind).toBe('due_soon');
    expect(await notificationsFor(h.value.ids.employee!, 'resubmit_due_soon', id)).toHaveLength(1);
    expect((await h.value.services.deadlines.sweep()).reminded).toBe(0);

    // Past the date.
    await h.value.pool.query(`UPDATE document_deadlines SET due_at = now() - interval '2 hour' WHERE document_id = $1`, [id]);
    expect((await h.value.services.deadlines.sweep()).overdue).toBe(1);
    expect(await notificationsFor(h.value.ids.employee!, 'resubmit_overdue', id)).toHaveLength(1);
    expect((await h.value.services.deadlines.sweep()).overdue).toBe(0);
    expect((await detailAs(id, 'employee')).deadline.overdue).toBe(true);
  });
});

describe('everyone concerned hears about a new paper and a new cycle', () => {
  it('tells the rest of the route about a new paper, but not the writer nor the stage it waits on', async () => {
    await createType('DLNH', [stepOf('dept_manager'), stepOf('factory_manager'), stepOf('accountant')]);
    await grantEmployee();
    const id = await submitted('DLNH');

    const laterStages = [...(await notificationsFor(h.value.ids.factorymanager!, 'document_created', id)), ...(await notificationsFor(h.value.ids.accountant!, 'document_created', id))];
    expect(laterStages.length).toBeGreaterThan(0);
    expect(laterStages[0]!.typeCode).toBe('DLNH');
    expect(typeof laterStages[0]!.number).toBe('string');

    // The writer is not told about their own paper, and the stage it waits on gets the action notice instead.
    expect(await notificationsFor(h.value.ids.employee!, 'document_created', id)).toHaveLength(0);
    expect(await notificationsFor(h.value.ids.deptmanager!, 'document_created', id)).toHaveLength(0);
    expect((await notificationsFor(h.value.ids.deptmanager!, 'awaiting_action', id)).length).toBeGreaterThan(0);
  });

  it('tells everyone who holds a role in a new cycle, and the people who own cycle definitions', async () => {
    const before = (await h.value.pool.query(`SELECT count(*)::int AS n FROM notifications WHERE event = 'cycle_created'`)).rows[0].n as number;
    await createType('DLNI', [stepOf('dept_manager'), stepOf('accountant'), stepOf('gm')]);
    const accountant = await notificationsFor(h.value.ids.accountant!, 'cycle_created');
    expect(accountant.some((p) => p.code === 'DLNI')).toBe(true);
    // The CFO owns the definitions and is told even though this cycle has no CFO stage.
    expect((await notificationsFor(h.value.ids.cfo!, 'cycle_created')).some((p) => p.code === 'DLNI')).toBe(true);
    // A role the cycle never uses is not told about it.
    expect((await notificationsFor(h.value.ids.accountsadmin!, 'cycle_created')).some((p) => p.code === 'DLNI')).toBe(false);
    expect((await h.value.pool.query(`SELECT count(*)::int AS n FROM notifications WHERE event = 'cycle_created'`)).rows[0].n as number).toBeGreaterThan(before);
  });

  it('announces a new version of a cycle only when the route actually changed', async () => {
    const typeId = await createType('DLNJ', [stepOf('dept_manager'), stepOf('factory_manager')]);
    const count = async () => (await h.value.pool.query(`SELECT count(*)::int AS n FROM notifications WHERE event = 'cycle_created' AND payload->>'code' = 'DLNJ'`)).rows[0].n as number;
    const before = await count();

    const body = {
      nameEn: 'DLNJ renamed only',
      nameAr: 'نوع DLNJ',
      creatorRoles: ['standard_user'],
      amountRequired: false,
      minAttachments: 0,
      enabled: true,
      terminalState: 'APPROVED',
      fields: [{ key: 'note', type: 'text', required: true, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' }],
      steps: [stepOf('dept_manager'), stepOf('factory_manager')],
    };
    expect((await h.value.call('PUT', `/admin/document-types/${typeId}`, { token: tokens.cfo!, body })).status).toBe(200);
    expect(await count()).toBe(before);

    const changed = { ...body, steps: [stepOf('dept_manager'), stepOf('factory_manager'), stepOf('accountant')] };
    expect((await h.value.call('PUT', `/admin/document-types/${typeId}`, { token: tokens.cfo!, body: changed })).status).toBe(200);
    expect(await count()).toBeGreaterThan(before);
  });
});
