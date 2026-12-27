import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'cfo', 'gm']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function submitted(): Promise<string> {
  const created = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'SLA check', amount: '100.00', currency: 'EGP', payload: { payee: 'Delta', paymentMethod: 'transfer', purpose: 'SLA' } },
  });
  await h.call('POST', `/documents/${created.body.id}/submit`, { token: tokens.employee!, body: { version: created.body.version } });
  return created.body.id as string;
}

async function events(userKey: string, docId: string): Promise<string[]> {
  const r = await h.pool.query(`SELECT event FROM notifications WHERE user_id = $1 AND document_id = $2`, [h.ids[userKey], docId]);
  return r.rows.map((x) => x.event as string);
}

describe('waiting-time reminders and escalation', () => {
  it('does nothing for a fresh step', async () => {
    const id = await submitted();
    const r = await h.services.sla.sweep({ remindAfterHours: 24, escalateAfterHours: 48 });
    expect(r.reminded + r.escalated).toBe(0);
    expect(await events('deptmanager', id)).not.toContain('step_reminder');
  });

  it('reminds the step holders once, then escalates to CFO and GM once', async () => {
    const id = await submitted();
    await h.pool.query(`UPDATE step_instances SET assigned_at = now() - interval '30 hours' WHERE document_id = $1`, [id]);
    const first = await h.services.sla.sweep({ remindAfterHours: 24, escalateAfterHours: 48 });
    expect(first.reminded).toBeGreaterThanOrEqual(1);
    expect(await events('deptmanager', id)).toContain('step_reminder');
    expect(await events('cfo', id)).not.toContain('step_escalated');
    const again = await h.services.sla.sweep({ remindAfterHours: 24, escalateAfterHours: 48 });
    expect(again.reminded).toBe(0);

    await h.pool.query(`UPDATE step_instances SET assigned_at = now() - interval '50 hours' WHERE document_id = $1`, [id]);
    const esc = await h.services.sla.sweep({ remindAfterHours: 24, escalateAfterHours: 48 });
    expect(esc.escalated).toBeGreaterThanOrEqual(1);
    expect(await events('cfo', id)).toContain('step_escalated');
    expect(await events('gm', id)).toContain('step_escalated');
    expect(await events('deptmanager', id)).toContain('step_escalated');
    const noRepeat = await h.services.sla.sweep({ remindAfterHours: 24, escalateAfterHours: 48 });
    expect(noRepeat.escalated).toBe(0);
    const audit = await h.pool.query(`SELECT action FROM audit_log WHERE entity_id = $1 AND action IN ('remind','escalate')`, [id]);
    // Manager notice at 24h and senior escalation at 48h are separate escalate entries.
    expect(audit.rows.map((x) => x.action).sort()).toEqual(['escalate', 'escalate', 'remind']);
  });
});
