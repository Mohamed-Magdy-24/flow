import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * Archive rule. Approved and paid documents are filed automatically once they have been closed for the configured
 * number of days (default 30, set by the CFO or GM). Filing one now is a manual action for the CFO or GM only.
 */
let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'factorymanager', 'accountant', 'finance', 'cfo', 'gm']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function draftAndSubmit(summary: string): Promise<string> {
  const c = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary, amount: '7.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'transfer', purpose: 'Policy' } },
  });
  expect(c.status).toBe(201);
  const id = c.body.id as string;
  const s = await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: c.body.version } });
  expect(s.status).toBe(204);
  return id;
}

/** Approves a document the way the workflow ends (test data), and sets when it closed. */
async function closeDocument(id: string, daysAgo: number): Promise<void> {
  await h.pool.query(`UPDATE documents SET status = 'APPROVED' WHERE id = $1`, [id]);
  await h.pool.query(`UPDATE documents SET closed_at = now() - make_interval(days => $2) WHERE id = $1`, [id, daysAgo]);
}

const filedFor = async (id: string) => (await h.pool.query('SELECT id FROM archive_items WHERE source_document_id = $1', [id])).rows;

describe('archive rule: automatic filing after N days', () => {
  it('the default is 30 days, readable by archive readers', async () => {
    const r = await h.call('GET', '/archive/policy', { token: tokens.accountant! });
    expect(r.status).toBe(200);
    expect(r.body.autoArchiveDays).toBe(30);
    expect((await h.call('GET', '/archive/policy', { token: tokens.employee! })).status).toBe(403);
  });

  it('only the CFO and GM can change the number of days; others are refused and nothing changes', async () => {
    for (const key of ['employee', 'factorymanager', 'accountant', 'finance']) {
      const r = await h.call('PUT', '/archive/policy', { token: tokens[key]!, body: { autoArchiveDays: 1 } });
      expect(r.status, `${key} must not change the rule`).toBe(403);
    }
    const now = await h.call('GET', '/archive/policy', { token: tokens.cfo! });
    expect(now.body.autoArchiveDays).toBe(30);
  });

  it('rejects values outside 0 to 3650 and non-whole numbers', async () => {
    for (const bad of [-1, 3651, 1.5, '7', null]) {
      const r = await h.call('PUT', '/archive/policy', { token: tokens.cfo!, body: { autoArchiveDays: bad } });
      expect(r.status, `value ${String(bad)}`).toBe(422);
    }
  });

  it('the CFO sets the number and the GM can change it too; the change is audited', async () => {
    const cfo = await h.call('PUT', '/archive/policy', { token: tokens.cfo!, body: { autoArchiveDays: 5 } });
    expect(cfo.status).toBe(200);
    expect(cfo.body.autoArchiveDays).toBe(5);
    const gm = await h.call('PUT', '/archive/policy', { token: tokens.gm!, body: { autoArchiveDays: 10 } });
    expect(gm.status).toBe(200);
    expect((await h.call('GET', '/archive/policy', { token: tokens.accountant! })).body.autoArchiveDays).toBe(10);
    const audit = await h.pool.query("SELECT count(*)::int AS n FROM audit_log WHERE entity = 'archive_policy'");
    expect(audit.rows[0].n).toBeGreaterThanOrEqual(2);
  });

  it('a document closed 10 days ago is not filed at 30 days, and is filed once the rule is 5 days', async () => {
    await h.call('PUT', '/archive/policy', { token: tokens.cfo!, body: { autoArchiveDays: 30 } });
    const id = await draftAndSubmit('MARK-POLICY closed ten days ago');
    await closeDocument(id, 10);
    await h.services.archive.autoFileCompleted(500);
    expect(await filedFor(id), 'not filed at 30 days').toHaveLength(0);

    await h.call('PUT', '/archive/policy', { token: tokens.cfo!, body: { autoArchiveDays: 5 } });
    await h.services.archive.autoFileCompleted(500);
    expect(await filedFor(id), 'filed at 5 days').toHaveLength(1);
    await h.call('PUT', '/archive/policy', { token: tokens.cfo!, body: { autoArchiveDays: 30 } });
  });

  it('a document closed 31 days ago is filed at 30 days', async () => {
    const id = await draftAndSubmit('MARK-POLICY closed 31 days ago');
    await closeDocument(id, 31);
    await h.services.archive.autoFileCompleted(500);
    expect(await filedFor(id)).toHaveLength(1);
  });
});

describe('archive now: manual filing for the CFO and GM only', () => {
  it('an approved document can be archived now by the CFO, and filing it again changes nothing', async () => {
    const id = await draftAndSubmit('MARK-POLICY manual');
    await closeDocument(id, 0);
    const refused = await h.call('POST', `/archive/documents/${id}/file`, { token: tokens.finance! });
    expect(refused.status).toBe(403);
    const first = await h.call('POST', `/archive/documents/${id}/file`, { token: tokens.cfo! });
    expect(first.status).toBe(201);
    const itemId = first.body.itemId as string;
    expect(itemId).toBeTypeOf('string');
    const again = await h.call('POST', `/archive/documents/${id}/file`, { token: tokens.gm! });
    expect(again.status).toBe(200);
    expect(again.body.itemId).toBe(itemId);
    expect(await filedFor(id)).toHaveLength(1);
    const linked = await h.call('GET', `/archive/by-document/${id}`, { token: tokens.accountant! });
    expect(linked.status).toBe(200);
  });

  it('a document that is still in review cannot be archived', async () => {
    const id = await draftAndSubmit('MARK-POLICY in review');
    const r = await h.call('POST', `/archive/documents/${id}/file`, { token: tokens.cfo! });
    expect(r.status).toBe(409);
    expect(await filedFor(id)).toHaveLength(0);
  });

  it('an unknown document is not found', async () => {
    const r = await h.call('POST', '/archive/documents/00000000-0000-4000-8000-000000000000/file', { token: tokens.cfo! });
    expect(r.status).toBe(404);
  });
});
