import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'cfo', 'gm']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

async function paper(summary: string): Promise<string> {
  const created = await h.call('POST', '/documents', {
    token: tokens.employee,
    body: {
      typeCode: 'CDV', siteId: h.sites.F1, summary, amount: '100.50', currency: 'EGP',
      payload: { payee: 'Delta', paymentMethod: 'transfer', purpose: 'Suggestions batch' },
    },
  });
  expect(created.status).toBe(201);
  return created.body.id as string;
}

describe('suggestions batch (#2/#7/#40/#52/#53/#54)', () => {
  it('extras carry amount in words and a QR; following tells the follower when the paper moves', async () => {
    const id = await paper('Followed paper');
    const extras = await h.call('GET', `/documents/${id}/extras`, { token: tokens.employee });
    expect(extras.status).toBe(200);
    expect(extras.body.amountWords.en).toContain('one hundred Egyptian pounds and fifty qirsh');
    expect(extras.body.amountWords.ar).toContain('مائة جنيهاً مصرياً وخمسون قرشاً');
    expect(extras.body.qr.modules.length).toBeGreaterThan(20);
    expect(extras.body.following).toBe(false);

    const draft = await h.call('GET', `/documents/${id}`, { token: tokens.employee });
    const submitted = await h.call('POST', `/documents/${id}/submit`, {
      token: tokens.employee, body: { version: draft.body.version },
    });
    expect(submitted.status, JSON.stringify(submitted.body)).toBe(204);
    const followed = await h.call('POST', `/documents/${id}/follow`, { token: tokens.cfo, body: {} });
    expect(followed.body).toEqual({ following: true, followerCount: 1 });
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee });
    const approved = await h.call('POST', `/documents/${id}/approve`, {
      token: tokens.deptmanager, body: { version: detail.body.version },
    });
    expect(approved.status).toBe(204);
    const notes = await h.pool.query(
      `SELECT event FROM notifications WHERE user_id = $1 AND document_id = $2 AND event = 'followed_paper_update'`,
      [h.ids.cfo, id],
    );
    expect(notes.rowCount).toBeGreaterThan(0);

    const unfollowed = await h.call('DELETE', `/documents/${id}/follow`, { token: tokens.cfo });
    expect(unfollowed.body.following).toBe(false);
  });

  it('autobuild generates a board and copy duplicates a cycle with its stages', async () => {
    const built = await h.call('POST', '/admin/cycles/autobuild', {
      token: tokens.cfo,
      body: { roles: ['dept_manager', 'cfo'], threshold: 10000, thresholdRole: 'gm' },
    });
    expect(built.status).toBe(200);
    expect(built.body.nodes.filter((n: { kind: string }) => n.kind === 'approval').length).toBe(3);
    expect(built.body.edges.some((e: { branch: string }) => e.branch === 'false')).toBe(true);

    const denied = await h.call('POST', '/admin/cycles/autobuild', {
      token: tokens.employee, body: { roles: ['cfo'] },
    });
    expect(denied.status).toBe(403);

    const cycles = await h.call('GET', '/admin/cycles', { token: tokens.cfo });
    const source = cycles.body.items[0];
    const copied = await h.call('POST', `/admin/cycles/${source.id}/copy`, { token: tokens.cfo, body: {} });
    expect(copied.status).toBe(200);
    expect(copied.body.code).toContain('_copy');
    const steps = await h.pool.query(
      'SELECT count(*)::int AS n FROM workflow_steps WHERE workflow_id = $1', [copied.body.id]);
    const sourceSteps = await h.pool.query(
      'SELECT count(*)::int AS n FROM workflow_steps WHERE workflow_id = $1', [source.id]);
    expect(steps.rows[0].n).toBe(sourceSteps.rows[0].n);
    expect(steps.rows[0].n).toBeGreaterThan(0);
  });

  it('a recurring paper raises a fresh draft when its slot falls due', async () => {
    const id = await paper('Monthly rent');
    const made = await h.call('POST', `/documents/${id}/recurring`, {
      token: tokens.employee, body: { cadence: 'monthly' },
    });
    expect(made.status).toBe(201);
    const listed = await h.call('GET', '/recurring-papers', { token: tokens.employee });
    expect(listed.body.items.some((r: { id: string }) => r.id === made.body.id)).toBe(true);

    await h.pool.query('UPDATE recurring_papers SET next_run_at = now() - interval \'1 hour\' WHERE id = $1',
      [made.body.id]);
    const swept = await h.services.paperExtras.sweepRecurring(new Date());
    expect(swept.created).toBe(1);
    const row = await h.pool.query(
      'SELECT last_document_id, next_run_at > now() AS future FROM recurring_papers WHERE id = $1', [made.body.id]);
    expect(row.rows[0].last_document_id).toBeTruthy();
    expect(row.rows[0].last_document_id).not.toBe(id);
    expect(row.rows[0].future).toBe(true);
    const draft = await h.pool.query('SELECT status, summary FROM documents WHERE id = $1',
      [row.rows[0].last_document_id]);
    expect(draft.rows[0]).toEqual({ status: 'DRAFT', summary: 'Monthly rent' });

    const paused = await h.call('PATCH', `/recurring-papers/${made.body.id}`, {
      token: tokens.employee, body: { active: false },
    });
    expect(paused.body.active).toBe(false);
    const deleted = await h.call('DELETE', `/recurring-papers/${made.body.id}`, { token: tokens.employee });
    expect(deleted.body.deleted).toBe(true);
  });
});
