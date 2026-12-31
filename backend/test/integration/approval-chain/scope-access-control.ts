import { describe, expect, it } from 'vitest';
import { draft, submit, h, tokens } from './full-9-approval-chain.js';

describe('scope and access control', () => {
  it('hides documents from users outside scope', async () => {
    const { id } = await draft('CDV');
    await submit(id);
    expect((await h.value.call('GET', `/documents/${id}`, { token: tokens.employee2! })).status).toBe(404);
    expect((await h.value.call('GET', `/documents/${id}`, { token: tokens.factorymanager2! })).status).toBe(404);
    expect((await h.value.call('GET', `/documents/${id}`, { token: tokens.factorymanager! })).status).toBe(200);
  });

  it('keeps drafts private to the creator', async () => {
    const { id } = await draft('PCV');
    expect((await h.value.call('GET', `/documents/${id}`, { token: tokens.cfo! })).status).toBe(404);
    const list = await h.value.call('GET', '/documents?scope=visible', { token: tokens.cfo! });
    expect(list.body.items.some((i: { id: string }) => i.id === id)).toBe(false);
  });

  it('does not let a user create documents in a factory they cannot access', async () => {
    const r = await h.value.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PCV', siteId: h.value.sites.F2, summary: 'Wrong site', amount: '10', currency: 'EGP', payload: { payee: 'X', purpose: 'Y' } },
    });
    expect(r.status).toBe(403);
  });

  it('validates the payload against the form schema', async () => {
    const r = await h.value.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.value.sites.F1, summary: 'Bad payload', amount: '10', currency: 'EGP', payload: { payee: 'X', paymentMethod: 'barter', purpose: 'Y', extra: 1 } },
    });
    expect(r.status).toBe(422);
  });

  it('requires an amount to submit financial documents', async () => {
    const r = await h.value.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PCV', siteId: h.value.sites.F1, summary: 'No amount', payload: { payee: 'X', purpose: 'Cleaning' } },
    });
    const sub = await h.value.call('POST', `/documents/${r.body.id}/submit`, { token: tokens.employee!, body: { version: r.body.version } });
    expect(sub.status).toBe(422);
  });

  it('applies the active factory header and rejects an inaccessible one', async () => {
    const ok = await h.value.call('GET', '/inbox', { token: tokens.deptmanager!, site: h.value.sites.F1 });
    expect(ok.status).toBe(200);
    const bad = await h.value.call('GET', '/inbox', { token: tokens.deptmanager!, site: h.value.sites.F2 });
    expect(bad.status).toBe(403);
    expect((await h.value.call('GET', '/inbox', { token: tokens.cfo!, site: 'ALL' })).status).toBe(200);
  });

  it('lets the administrator tier manage factories, while everyone else cannot', async () => {
    const body = { code: 'F3', nameEn: 'Factory North', nameAr: 'المصنع الثالث' };
    // The administrator tier (CEO/GM/CFO) carries full access, so the GM manages factories too.
    expect((await h.value.call('POST', '/sites', { token: tokens.gm!, body: { ...body, code: 'F4', nameEn: 'Factory GM' } })).status).toBe(201);
    expect((await h.value.call('POST', '/sites', { token: tokens.employee!, body: { ...body, code: 'F5', nameEn: 'Factory Employee' } })).status).toBe(403);
    expect((await h.value.call('POST', '/sites', { token: tokens.cfo!, body })).status).toBe(201);
    expect((await h.value.call('POST', '/sites', { token: tokens.cfo!, body })).status).toBe(409);
    const unknown = await h.value.call('PUT', `/users/${h.value.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: ['00000000-0000-4000-8000-000000000000'] } });
    expect(unknown.status).toBe(422);
    // User accounts are managed by the CFO and the GM alike.
    expect((await h.value.call('GET', '/users', { token: tokens.gm! })).status).toBe(200);
    expect((await h.value.call('GET', '/users', { token: tokens.employee! })).status).toBe(403);
    expect((await h.value.call('GET', '/users', { token: tokens.cfo! })).body.items.length).toBeGreaterThan(5);
    expect((await h.value.call('PUT', `/users/${h.value.ids.employee}/sites`, { token: tokens.employee!, body: { siteIds: [h.value.sites.F1] } })).status).toBe(403);
    expect((await h.value.call('PUT', `/users/${h.value.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: [h.value.sites.F1] } })).status).toBe(204);
  });

  it('rejects unauthenticated and malformed requests', async () => {
    expect((await h.value.call('GET', '/documents')).status).toBe(401);
    expect((await h.value.call('GET', '/documents', { token: 'not-a-token' })).status).toBe(401);
    expect((await h.value.call('GET', '/documents/not-a-uuid', { token: tokens.employee! })).status).toBe(422);
  });
});

describe('concurrency', () => {
  it('lets exactly one of two simultaneous approvals win', async () => {
    const { id } = await draft('CDV');
    await submit(id);
    const d = await h.value.call('GET', `/documents/${id}`, { token: tokens.deptmanager! });
    const results = await Promise.all([
      h.value.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: d.body.version } }),
      h.value.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: d.body.version } }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
    const after = await h.value.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(after.body.currentStep).toBe(2);
  });
});

describe('list sorting', () => {
  it('sort=waiting returns in-review documents longest-waiting first', async () => {
    const r = await h.value.call('GET', '/documents?status=IN_REVIEW&scope=visible&sort=waiting&page=1&page_size=50', { token: tokens.cfo! });
    expect(r.status).toBe(200);
    const items = (r.body as { items: { stepAssignedAt: string | null }[] }).items;
    const assigned = items.map((d) => d.stepAssignedAt).filter((x): x is string => x !== null);
    const sorted = [...assigned].sort();
    expect(assigned).toEqual(sorted);

    const def = await h.value.call('GET', '/documents?status=IN_REVIEW&scope=visible&page=1&page_size=50', { token: tokens.cfo! });
    expect(def.status).toBe(200);
    const updated = (def.body as { items: { updatedAt: string }[] }).items.map((d) => d.updatedAt);
    const desc = [...updated].sort().reverse();
    expect(updated).toEqual(desc);
  });
});
