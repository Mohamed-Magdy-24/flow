import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

const CHAIN = ['deptmanager', 'factorymanager', 'accountsadmin', 'accountant', 'supervisor', 'accountsmanager', 'treasury', 'cfo', 'gm'];

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', ...CHAIN, 'factorymanager2', 'finance']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function draft(typeCode: 'CDV' | 'PR' | 'PCV', site = h.sites.F1, as = 'employee') {
  const payload =
    typeCode === 'PR'
      ? { description: 'Spare bearings for line 2', requiredBy: '2026-12-20' }
      : typeCode === 'CDV'
        ? { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts payment' }
        : { payee: 'Corner Shop', purpose: 'Cleaning supplies' };
  const r = await h.call('POST', '/documents', {
    token: tokens[as]!,
    body: { typeCode, siteId: site, summary: `Test ${typeCode}`, amount: typeCode === 'PR' ? null : '1500.50', currency: 'EGP', payload },
  });
  expect(r.status).toBe(201);
  return r.body as { id: string; version: number };
}

async function submit(id: string, as = 'employee') {
  const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  const r = await h.call('POST', `/documents/${id}/submit`, { token: tokens[as]!, body: { version: d.body.version } });
  expect(r.status).toBe(204);
}

async function act(id: string, as: string, action: 'approve' | 'return' | 'relay' | 'receive', extra: Record<string, unknown> = {}) {
  const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  if (d.status !== 200) return d;
  return h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: d.body.version, ...extra } });
}

describe('FULL_9 approval chain', () => {
  it('moves a CDV through all nine stages in order and ends APPROVED', async () => {
    const { id } = await draft('CDV');
    await submit(id);
    for (const [i, who] of CHAIN.entries()) {
      const before = await h.call('GET', `/documents/${id}`, { token: tokens[who]! });
      expect(before.body.currentStep).toBe(i + 1);
      expect(before.body.actions.approve).toBe(true);
      expect((await act(id, who, 'approve')).status).toBe(204);
    }
    const done = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(done.body.status).toBe('APPROVED');
    expect(done.body.number).toMatch(/^CDV-BNF-\d{4}-\d{5}$/);
    expect(done.body.handover.length).toBe(10);
  });

  it('rejects approval by a role that is not at the current stage (no skipping)', async () => {
    const { id } = await draft('CDV');
    await submit(id);
    for (const who of ['cfo', 'gm', 'finance', 'accountsadmin']) {
      const r = await act(id, who, 'approve');
      expect([403, 404]).toContain(r.status);
    }
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(d.body.currentStep).toBe(1);
  });

  it('forbids the creator from approving and any user from approving twice', async () => {
    const { id } = await draft('PCV');
    await submit(id);
    expect((await act(id, 'employee', 'approve')).status).toBe(403);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(403);
  });

  it('returns from stage 2 straight to the creator, who resubmits with the same number and restarts at stage 1', async () => {
    const { id } = await draft('CDV');
    await submit(id);
    await act(id, 'deptmanager', 'approve');
    const short = await act(id, 'factorymanager', 'return', { comment: 'short' });
    expect(short.status).toBe(422);
    const ok = await act(id, 'factorymanager', 'return', { comment: 'Attach the signed quotation first' });
    expect(ok.status).toBe(204);
    const returned = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(returned.body.status).toBe('RETURNED');
    expect(returned.body.returnedComment).toBe('Attach the signed quotation first');
    const number = returned.body.number;
    await submit(id);
    const again = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(again.body.status).toBe('IN_REVIEW');
    expect(again.body.currentStep).toBe(1);
    expect(again.body.number).toBe(number);
    expect(again.body.revision).toBe(2);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);
  });

  it('routes a return from stage 5 through Accounts Admin before the creator', async () => {
    const { id } = await draft('CDV');
    await submit(id);
    for (const who of CHAIN.slice(0, 4)) await act(id, who, 'approve');
    expect((await act(id, 'supervisor', 'return', { comment: 'Amount does not match the invoice' })).status).toBe(204);
    const mid = await h.call('GET', `/documents/${id}`, { token: tokens.accountsadmin! });
    expect(mid.body.status).toBe('RETURNED_TO_ADMIN');
    expect(mid.body.actions.relay).toBe(true);
    const inbox = await h.call('GET', '/inbox', { token: tokens.accountsadmin! });
    expect(inbox.body.items.some((i: { id: string }) => i.id === id)).toBe(true);
    expect((await act(id, 'supervisor', 'relay')).status).toBe(403);
    expect((await act(id, 'accountsadmin', 'relay', { note: 'Please correct and resubmit' })).status).toBe(204);
    const end = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(end.body.status).toBe('RETURNED');
    expect(end.body.returnedComment).toContain('Please correct and resubmit');
  });

  it('stops PR at Purchasing after two stages', async () => {
    const { id } = await draft('PR');
    await submit(id);
    await act(id, 'deptmanager', 'approve');
    await act(id, 'factorymanager', 'approve');
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(d.body.status).toBe('AT_PURCHASING');
    expect(d.body.currentStep).toBeNull();
  });

  it('rejects a stale version with 409', async () => {
    const { id, version } = await draft('PCV');
    await submit(id);
    const r = await h.call('POST', `/documents/${id}/withdraw`, { token: tokens.employee!, body: { version } });
    expect(r.status).toBe(409);
  });

  it('issues sequential numbers per type, year and factory', async () => {
    const a = await draft('PCV');
    const b = await draft('PCV');
    await submit(a.id);
    await submit(b.id);
    const na = (await h.call('GET', `/documents/${a.id}`, { token: tokens.employee! })).body.number as string;
    const nb = (await h.call('GET', `/documents/${b.id}`, { token: tokens.employee! })).body.number as string;
    expect(Number(nb.slice(-5)) - Number(na.slice(-5))).toBe(1);
  });

  it('writes in-app notifications for the next holder and the creator', async () => {
    const { id } = await draft('CDV');
    await submit(id);
    const n = await h.call('GET', '/notifications', { token: tokens.deptmanager! });
    expect(n.body.items.some((x: { documentId: string; event: string }) => x.documentId === id && x.event === 'awaiting_action')).toBe(true);
    await act(id, 'deptmanager', 'return', { comment: 'Missing cost center details' });
    const mine = await h.call('GET', '/notifications', { token: tokens.employee! });
    expect(mine.body.items.some((x: { documentId: string; event: string }) => x.documentId === id && x.event === 'returned')).toBe(true);
    expect(mine.body.unread).toBeGreaterThan(0);
    expect((await h.call('POST', '/notifications/read-all', { token: tokens.employee! })).status).toBe(204);
    expect((await h.call('GET', '/notifications', { token: tokens.employee! })).body.unread).toBe(0);
  });

  it('keeps the hash-chained audit log consistent', async () => {
    const rows = (await h.pool.query('SELECT seq, prev_hash, hash FROM audit_log ORDER BY seq')).rows;
    expect(rows.length).toBeGreaterThan(10);
    for (let i = 1; i < rows.length; i++) expect(rows[i].prev_hash).toBe(rows[i - 1].hash);
  });
});

describe('scope and access control', () => {
  it('hides documents from users outside scope', async () => {
    const { id } = await draft('CDV');
    await submit(id);
    expect((await h.call('GET', `/documents/${id}`, { token: tokens.employee2! })).status).toBe(404);
    expect((await h.call('GET', `/documents/${id}`, { token: tokens.factorymanager2! })).status).toBe(404);
    expect((await h.call('GET', `/documents/${id}`, { token: tokens.factorymanager! })).status).toBe(200);
  });

  it('keeps drafts private to the creator', async () => {
    const { id } = await draft('PCV');
    expect((await h.call('GET', `/documents/${id}`, { token: tokens.cfo! })).status).toBe(404);
    const list = await h.call('GET', '/documents?scope=visible', { token: tokens.cfo! });
    expect(list.body.items.some((i: { id: string }) => i.id === id)).toBe(false);
  });

  it('does not let a user create documents in a factory they cannot access', async () => {
    const r = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PCV', siteId: h.sites.F2, summary: 'Wrong site', amount: '10', currency: 'EGP', payload: { payee: 'X', purpose: 'Y' } },
    });
    expect(r.status).toBe(403);
  });

  it('validates the payload against the form schema', async () => {
    const r = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Bad payload', amount: '10', currency: 'EGP', payload: { payee: 'X', paymentMethod: 'barter', purpose: 'Y', extra: 1 } },
    });
    expect(r.status).toBe(422);
  });

  it('requires an amount to submit financial documents', async () => {
    const r = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PCV', siteId: h.sites.F1, summary: 'No amount', payload: { payee: 'X', purpose: 'Cleaning' } },
    });
    const sub = await h.call('POST', `/documents/${r.body.id}/submit`, { token: tokens.employee!, body: { version: r.body.version } });
    expect(sub.status).toBe(422);
  });

  it('applies the active factory header and rejects an inaccessible one', async () => {
    const ok = await h.call('GET', '/inbox', { token: tokens.deptmanager!, site: h.sites.F1 });
    expect(ok.status).toBe(200);
    const bad = await h.call('GET', '/inbox', { token: tokens.deptmanager!, site: h.sites.F2 });
    expect(bad.status).toBe(403);
    expect((await h.call('GET', '/inbox', { token: tokens.cfo!, site: 'ALL' })).status).toBe(200);
  });

  it('lets only the CFO manage factories, while the GM shares user admin', async () => {
    const body = { code: 'F3', nameEn: 'Factory 3', nameAr: 'المصنع الثالث' };
    expect((await h.call('POST', '/sites', { token: tokens.gm!, body })).status).toBe(403);
    expect((await h.call('POST', '/sites', { token: tokens.cfo!, body })).status).toBe(201);
    expect((await h.call('POST', '/sites', { token: tokens.cfo!, body })).status).toBe(409);
    const unknown = await h.call('PUT', `/users/${h.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: ['00000000-0000-4000-8000-000000000000'] } });
    expect(unknown.status).toBe(422);
    // User accounts are managed by the CFO and the GM alike.
    expect((await h.call('GET', '/users', { token: tokens.gm! })).status).toBe(200);
    expect((await h.call('GET', '/users', { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('GET', '/users', { token: tokens.cfo! })).body.items.length).toBeGreaterThan(5);
    expect((await h.call('PUT', `/users/${h.ids.employee}/sites`, { token: tokens.employee!, body: { siteIds: [h.sites.F1] } })).status).toBe(403);
    expect((await h.call('PUT', `/users/${h.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: [h.sites.F1] } })).status).toBe(204);
  });

  it('rejects unauthenticated and malformed requests', async () => {
    expect((await h.call('GET', '/documents')).status).toBe(401);
    expect((await h.call('GET', '/documents', { token: 'not-a-token' })).status).toBe(401);
    expect((await h.call('GET', '/documents/not-a-uuid', { token: tokens.employee! })).status).toBe(422);
  });
});

describe('concurrency', () => {
  it('lets exactly one of two simultaneous approvals win', async () => {
    const { id } = await draft('CDV');
    await submit(id);
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.deptmanager! });
    const results = await Promise.all([
      h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: d.body.version } }),
      h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: d.body.version } }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
    const after = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(after.body.currentStep).toBe(2);
  });
});

describe('list sorting', () => {
  it('sort=waiting returns in-review documents longest-waiting first', async () => {
    const r = await h.call('GET', '/documents?status=IN_REVIEW&scope=visible&sort=waiting&page=1&page_size=50', { token: tokens.cfo! });
    expect(r.status).toBe(200);
    const items = (r.body as { items: { stepAssignedAt: string | null }[] }).items;
    const assigned = items.map((d) => d.stepAssignedAt).filter((x): x is string => x !== null);
    const sorted = [...assigned].sort();
    expect(assigned).toEqual(sorted);

    const def = await h.call('GET', '/documents?status=IN_REVIEW&scope=visible&page=1&page_size=50', { token: tokens.cfo! });
    expect(def.status).toBe(200);
    const updated = (def.body as { items: { updatedAt: string }[] }).items.map((d) => d.updatedAt);
    const desc = [...updated].sort().reverse();
    expect(updated).toEqual(desc);
  });
});
