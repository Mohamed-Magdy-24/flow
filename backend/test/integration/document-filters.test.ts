import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager', 'factorymanager', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function draft(as: string, site: string, summary: string, amount: string | null): Promise<string> {
  const r = await h.call('POST', '/documents', {
    token: tokens[as]!,
    body: { typeCode: 'CDV', siteId: site, summary, amount, currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Filters' } },
  });
  expect(r.status).toBe(201);
  return (r.body as { id: string }).id;
}

async function list(as: string, qs: string): Promise<{ status: number; ids: string[] }> {
  const r = await h.call('GET', `/documents?scope=visible&${qs}`, { token: tokens[as]! });
  return { status: r.status, ids: ((r.body as { items?: { id: string }[] }).items ?? []).map((i) => i.id) };
}

describe('document list filters', () => {
  it('narrows by amount range, creation day, creator and factory', async () => {
    const small = await draft('employee', h.sites.F1, 'filter-small', '100.00');
    const large = await draft('employee', h.sites.F1, 'filter-large', '5000.00');
    const otherFactory = await draft('employee2', h.sites.F2, 'filter-other-factory', '5000.00');
    // Submitted, so the visible list may show them to the CFO: a draft is its writer's alone.
    for (const [as, id] of [['employee', small], ['employee', large], ['employee2', otherFactory]] as const) {
      const detail = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
      expect((await h.call('POST', `/documents/${id}/submit`, { token: tokens[as]!, body: { version: detail.body.version } })).status).toBe(204);
    }
    // Backdate one paper so the day range has something to exclude.
    await h.pool.query(`UPDATE documents SET created_at = '2026-01-10T12:00:00Z' WHERE id = $1`, [small]);

    const byAmount = await list('cfo', 'amountMin=1000&amountMax=9000&currency=EGP');
    expect(byAmount.ids).toContain(large);
    expect(byAmount.ids).not.toContain(small);

    const byDay = await list('cfo', 'createdFrom=2026-01-01&createdTo=2026-01-31');
    expect(byDay.ids).toContain(small);
    expect(byDay.ids).not.toContain(large);

    const byCreator = await list('cfo', `creatorId=${h.ids.employee2}`);
    expect(byCreator.ids).toContain(otherFactory);
    expect(byCreator.ids).not.toContain(large);

    // The factory named by the filter wins over the active-factory header.
    const r = await h.call('GET', `/documents?scope=visible&siteId=${h.sites.F2}`, { token: tokens.cfo!, site: h.sites.F1 });
    const ids = (r.body as { items: { id: string }[] }).items.map((i) => i.id);
    expect(ids).toContain(otherFactory);
    expect(ids).not.toContain(large);

    // A factory the reader cannot reach is refused, not silently emptied.
    expect((await list('employee', `siteId=${h.sites.F2}`)).status).toBe(403);
  });

  it('finds a paper by who holds it now, and only while they hold it', async () => {
    const id = await draft('employee', h.sites.F1, 'filter-held', '250.00');
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect((await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: detail.body.version } })).status).toBe(204);

    // Stage 1 resolves to the creator's department manager.
    expect((await list('cfo', `handlerId=${h.ids.deptmanager}`)).ids).toContain(id);
    expect((await list('cfo', `handlerId=${h.ids.factorymanager}`)).ids).not.toContain(id);
    // The creator never holds their own stage.
    expect((await list('cfo', `handlerId=${h.ids.employee}&status=IN_REVIEW`)).ids).not.toContain(id);
  });

  it('refuses malformed and unknown filters instead of ignoring them', async () => {
    expect((await list('cfo', 'createdFrom=2026-12-15&createdTo=2026-12-01')).status).toBe(422);
    expect((await list('cfo', 'amountMin=900&amountMax=100')).status).toBe(422);
    expect((await list('cfo', 'createdFrom=2026-02-30')).status).toBe(422);
    expect((await list('cfo', 'payee=Delta')).status).toBe(422);
    expect((await list('cfo', 'creatorId=not-a-uuid')).status).toBe(422);
  });
});

describe('saved filter editing and sharing', () => {
  it('renames, edits, shares read-only, and unshares', async () => {
    const created = await h.call('POST', '/saved-filters', {
      token: tokens.employee!,
      body: { name: 'Big CDVs', params: { type: 'CDV', amountMin: '1000' } },
    });
    expect(created.status).toBe(201);
    const id = (created.body as { id: string }).id;
    expect(created.body.mine).toBe(true);
    expect(created.body.shares).toEqual([]);

    const renamed = await h.call('PATCH', `/saved-filters/${id}`, { token: tokens.employee!, body: { name: 'Big papers' } });
    expect(renamed.status).toBe(200);
    expect(renamed.body.name).toBe('Big papers');
    expect(renamed.body.params).toEqual({ type: 'CDV', amountMin: '1000' });

    const edited = await h.call('PATCH', `/saved-filters/${id}`, {
      token: tokens.employee!,
      body: { params: { type: 'CDV', amountMin: '5000', handlerId: h.ids.deptmanager } },
    });
    expect(edited.status).toBe(200);
    expect(edited.body.params.amountMin).toBe('5000');

    // Nobody else sees it yet, and a stranger cannot tell it exists.
    expect(((await h.call('GET', '/saved-filters', { token: tokens.employee2! })).body.items as unknown[]).length).toBe(0);
    expect((await h.call('PATCH', `/saved-filters/${id}`, { token: tokens.employee2!, body: { name: 'Mine now' } })).status).toBe(404);

    const shared = await h.call('POST', `/saved-filters/${id}/shares`, {
      token: tokens.employee!,
      body: { subjectKind: 'user', userId: h.ids.employee2 },
    });
    expect(shared.status).toBe(201);
    expect(shared.body.shares).toHaveLength(1);
    const shareId = shared.body.shares[0].id as string;

    // Sharing again with the same person is the same grant.
    const again = await h.call('POST', `/saved-filters/${id}/shares`, {
      token: tokens.employee!,
      body: { subjectKind: 'user', userId: h.ids.employee2 },
    });
    expect(again.body.shares).toHaveLength(1);

    // The recipient sees it, marked as someone else's, and cannot change it.
    const seen = (await h.call('GET', '/saved-filters', { token: tokens.employee2! })).body.items as { id: string; mine: boolean; ownerName: string; shares: unknown[] }[];
    expect(seen).toHaveLength(1);
    expect(seen[0]!.mine).toBe(false);
    expect(seen[0]!.shares).toEqual([]);
    expect((await h.call('PATCH', `/saved-filters/${id}`, { token: tokens.employee2!, body: { name: 'Mine now' } })).status).toBe(403);
    expect((await h.call('DELETE', `/saved-filters/${id}`, { token: tokens.employee2! })).status).toBe(403);
    expect(
      (await h.call('POST', `/saved-filters/${id}/shares`, { token: tokens.employee2!, body: { subjectKind: 'role', role: 'cfo' } })).status,
    ).toBe(403);

    // Role and factory shares reach their members too.
    expect((await h.call('POST', `/saved-filters/${id}/shares`, { token: tokens.employee!, body: { subjectKind: 'role', role: 'cfo' } })).status).toBe(201);
    expect(((await h.call('GET', '/saved-filters', { token: tokens.cfo! })).body.items as unknown[]).length).toBe(1);

    const unshared = await h.call('DELETE', `/saved-filters/${id}/shares/${shareId}`, { token: tokens.employee! });
    expect(unshared.status).toBe(200);
    expect(((await h.call('GET', '/saved-filters', { token: tokens.employee2! })).body.items as unknown[]).length).toBe(0);
  });

  it('refuses shares that name nobody, everybody, or the owner', async () => {
    const created = await h.call('POST', '/saved-filters', { token: tokens.employee!, body: { name: 'Share checks', params: {} } });
    const id = (created.body as { id: string }).id;
    const share = (body: unknown) => h.call('POST', `/saved-filters/${id}/shares`, { token: tokens.employee!, body });
    expect((await share({ subjectKind: 'user' })).status).toBe(422);
    expect((await share({ subjectKind: 'user', userId: h.ids.employee })).status).toBe(422);
    expect((await share({ subjectKind: 'user', userId: h.ids.employee2, role: 'cfo' })).status).toBe(422);
    expect((await share({ subjectKind: 'role', role: 'no_such_role' })).status).toBe(422);
    expect((await share({ subjectKind: 'site', siteId: '00000000-0000-4000-8000-000000000099' })).status).toBe(422);
    expect((await h.call('PATCH', `/saved-filters/${id}`, { token: tokens.employee!, body: {} })).status).toBe(422);
    expect((await h.call('POST', '/saved-filters', { token: tokens.employee!, body: { name: 'Bad', params: { amountMin: 'x' } } })).status).toBe(422);
  });
});
