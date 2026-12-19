import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * The factory personal-link binding and paper hand-over, against a mock NAV.
 * Example factories only: BNF is h.sites.F1 and RNF is h.sites.F2 in the
 * seeded demo data; the CFO reaches both, the accountant is assigned to
 * both, employee is BNF only and employee2 is RNF only. Each person links
 * their own NAV user per factory they reach. No live NAV is called: what
 * NAV's own account may see stays NAV's decision.
 */

let h: Harness;
let nav: Server;
let navBase = '';
const tokens: Record<string, string> = {};

beforeAll(async () => {
  nav = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ value: [{ No: 'PI-200', Description: 'Bound pull', Posting_Date: '2026-12-01', Document_Type: 'Invoice' }] }));
  });
  await new Promise<void>((resolve) => nav.listen(0, '127.0.0.1', resolve));
  navBase = `http://127.0.0.1:${(nav.address() as { port: number }).port}/OData`;
  h = await startHarness();
  for (const key of ['cfo', 'accountant', 'employee', 'employee2']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
  await new Promise<void>((resolve) => nav.close(() => resolve()));
});

const code = () => `NAV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

async function boundConnection(siteId: string, token = tokens.cfo!): Promise<string> {
  const r = await h.call('POST', '/integrations', {
    token,
    body: { code: code(), nameEn: 'Navision bound', nameAr: 'نافيجن', enabled: true, siteId },
  });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.id as string;
}

describe('a factory-bound connection is a personal link', () => {
  it('each person links their own account per factory they reach, and no other', async () => {
    // The BNF-only employee links their own NAV user to BNF without being an
    // integration administrator, adds its source and tests it themselves.
    const mine = await boundConnection(h.sites.F1, tokens.employee!);
    const source = await h.call('POST', `/integrations/${mine}/sources`, {
      token: tokens.employee!,
      body: { kind: 'odata', name: 'Invoices', serviceUrl: navBase, entitySet: "Company('BNF')/Purchase_Invoice", top: 10, keyField: 'No', headers: {}, authMode: 'basic', authUsername: 'employee.nav', secret: 'own-key' },
    });
    expect(source.status, JSON.stringify(source.body)).toBe(201);
    const tested = await h.call('POST', `/integrations/${mine}/sources/${source.body.id}/test`, { token: tokens.employee! });
    expect(tested.status, JSON.stringify(tested.body)).toBe(200);
    expect(tested.body.diagnosis).toBe('ok');

    // The same employee cannot link RNF, and cannot create a company
    // (unbound) connection: that stays with integration administrators.
    const otherFactory = await h.call('POST', '/integrations', {
      token: tokens.employee!,
      body: { code: code(), nameEn: 'Navision bound', nameAr: 'نافيجن', enabled: true, siteId: h.sites.F2 },
    });
    expect(otherFactory.status).toBeGreaterThanOrEqual(400);
    const unbound = await h.call('POST', '/integrations', {
      token: tokens.employee!,
      body: { code: code(), nameEn: 'Company link', nameAr: 'نافيجن', enabled: true },
    });
    expect(unbound.status).toBe(403);

    // The accountant reaches both factories, so they link one per factory.
    await boundConnection(h.sites.F1, tokens.accountant!);
    await boundConnection(h.sites.F2, tokens.accountant!);
  });

  it('a personal link cannot be shared, listed or used by anybody else', async () => {
    const id = await boundConnection(h.sites.F1, tokens.employee!);
    const source = await h.call('POST', `/integrations/${id}/sources`, {
      token: tokens.employee!,
      body: { kind: 'odata', name: 'Invoices', serviceUrl: navBase, entitySet: "Company('BNF')/Purchase_Invoice", top: 10, keyField: 'No', headers: {} },
    });
    expect(source.status).toBe(201);
    for (const body of [
      { subjectKind: 'user', userId: h.ids.accountant },
      { subjectKind: 'site', siteId: h.sites.F1 },
      { subjectKind: 'site', siteId: h.sites.F2 },
    ]) {
      const share = await h.call('POST', `/integrations/${id}/shares`, { token: tokens.employee!, body });
      expect(share.status, JSON.stringify(body)).toBeGreaterThanOrEqual(400);
    }
    // Not even a colleague in the same factory, nor the CFO, reads through it.
    for (const token of [tokens.accountant!, tokens.cfo!]) {
      const listed = await h.call('GET', `/integrations/${id}/sources`, { token });
      expect(listed.status).toBe(404);
      const pulled = await h.call('POST', `/integrations/${id}/sources/${source.body.id}/pull`, { token });
      expect(pulled.status).toBe(404);
    }
    const usable = await h.call('GET', '/integrations/usable', { token: tokens.accountant! });
    expect(usable.body.items.some((c: { id: string }) => c.id === id)).toBe(false);
  });

  it('a mapping on a personal link names its factory only, and only the owner pull mapping', async () => {
    const id = await boundConnection(h.sites.F1);
    const type = (await h.pool.query('SELECT code FROM document_types ORDER BY created_at LIMIT 1')).rows[0];
    const wrongMapping = await h.call('POST', `/integrations/${id}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'create_document', typeCode: type.code, siteId: h.sites.F2, createdByUserId: h.ids.cfo },
    });
    expect(wrongMapping.status).toBeGreaterThanOrEqual(400);
    const rightMapping = await h.call('POST', `/integrations/${id}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'create_document', typeCode: type.code, siteId: h.sites.F1, createdByUserId: h.ids.cfo },
    });
    expect(rightMapping.status, JSON.stringify(rightMapping.body)).toBe(201);

    // A non-administrator owner may add only their own pull mapping.
    const mine = await boundConnection(h.sites.F1, tokens.employee!);
    const pushRule = await h.call('POST', `/integrations/${mine}/mappings`, {
      token: tokens.employee!,
      body: { targetKind: 'push_document', typeCode: type.code, siteId: h.sites.F1 },
    });
    expect(pushRule.status).toBe(403);
    const endpoint = await h.call('POST', `/integrations/${mine}/endpoints`, {
      token: tokens.employee!,
      body: { direction: 'outbound', url: 'https://example.com/hook' },
    });
    expect(endpoint.status).toBe(403);
  });

  it('losing the factory stops the personal link; re-granting restores it', async () => {
    const id = await boundConnection(h.sites.F1, tokens.employee!);
    const before = await h.call('GET', '/integrations/usable', { token: tokens.employee! });
    expect(before.body.items.some((c: { id: string }) => c.id === id)).toBe(true);
    // The CFO takes BNF away from the employee (assigning factories is the
    // access right), then gives it back.
    const sites = (await h.pool.query('SELECT site_id FROM user_sites WHERE user_id = $1', [h.ids.employee])).rows.map((r) => r.site_id as string);
    const removed = await h.call('PUT', `/users/${h.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: sites.filter((x) => x !== h.sites.F1) } });
    expect(removed.status, JSON.stringify(removed.body)).toBe(204);
    const during = await h.call('GET', '/integrations/usable', { token: tokens.employee! });
    expect(during.body.items.some((c: { id: string }) => c.id === id)).toBe(false);
    const restored = await h.call('PUT', `/users/${h.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: sites } });
    expect(restored.status).toBe(204);
    const after = await h.call('GET', '/integrations/usable', { token: tokens.employee! });
    expect(after.body.items.some((c: { id: string }) => c.id === id)).toBe(true);
  });

  it('factories are data: an administrator creates one, assigns a person, who then links it', async () => {
    const denied = await h.call('POST', '/sites', {
      token: tokens.employee!,
      body: { code: 'NEW1', nameEn: 'New factory', nameAr: 'مصنع جديد' },
    });
    expect(denied.status).toBe(403);
    const made = await h.call('POST', '/sites', {
      token: tokens.cfo!,
      body: { code: `F${Math.random().toString(36).slice(2, 6).toUpperCase()}`, nameEn: 'New factory', nameAr: 'مصنع جديد' },
    });
    expect(made.status, JSON.stringify(made.body)).toBe(201);
    const newSiteId = made.body.id as string;
    // Before assignment the employee cannot link it; after, they can.
    const early = await h.call('POST', '/integrations', {
      token: tokens.employee!,
      body: { code: code(), nameEn: 'Navision bound', nameAr: 'نافيجن', enabled: true, siteId: newSiteId },
    });
    expect(early.status).toBeGreaterThanOrEqual(400);
    const sites = (await h.pool.query('SELECT site_id FROM user_sites WHERE user_id = $1', [h.ids.employee])).rows.map((r) => r.site_id as string);
    const assigned = await h.call('PUT', `/users/${h.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: [...sites, newSiteId] } });
    expect(assigned.status).toBe(204);
    await boundConnection(newSiteId, tokens.employee!);
    const unassigned = await h.call('PUT', `/users/${h.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: sites } });
    expect(unassigned.status).toBe(204);
  });

  it('an administrator cannot share their own bound link either, and a deny stops linking', async () => {
    const id = await boundConnection(h.sites.F1);
    const share = await h.call('POST', `/integrations/${id}/shares`, {
      token: tokens.cfo!,
      body: { subjectKind: 'user', userId: h.ids.accountant },
    });
    expect(share.status, JSON.stringify(share.body)).toBeGreaterThanOrEqual(400);

    // integrations.ownAccount is everyone's by default and deny-able per person.
    const deny = await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, {
      token: tokens.cfo!,
      body: { overrides: [{ key: 'integrations.ownAccount', effect: 'deny' }] },
    });
    expect(deny.status, JSON.stringify(deny.body)).toBe(204);
    const refused = await h.call('POST', '/integrations', {
      token: tokens.employee!,
      body: { code: code(), nameEn: 'Navision bound', nameAr: 'نافيجن', enabled: true, siteId: h.sites.F1 },
    });
    expect(refused.status).toBe(403);
    const cleared = await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, {
      token: tokens.cfo!,
      body: { overrides: [] },
    });
    expect(cleared.status).toBe(204);
  });

  it('the push queue never queues the other factory\u2019s paper on a bound connection', async () => {
    const id = await boundConnection(h.sites.F1);
    const type = (await h.pool.query('SELECT id, code, workflow_id FROM document_types ORDER BY created_at LIMIT 1')).rows[0];
    const mapping = await h.pool.query(
      `INSERT INTO integration_mappings (integration_id, target_kind, type_code, trigger_status_code, reference_field, target_entity_set, field_map, created_by_user_id)
       VALUES ($1, 'push_document', $2, 'APPROVED', 'nav_code', 'Purchase_Invoice', '{"document.summary":"Description"}'::jsonb, $3) RETURNING id`,
      [id, type.code, h.ids.cfo],
    );
    const docs: Record<string, string> = {};
    for (const [key, siteId] of [['bnf', h.sites.F1], ['rnf', h.sites.F2]] as const) {
      const d = await h.pool.query(
        `INSERT INTO documents (doc_type_id, workflow_id, site_id, creator_id, summary, payload, status)
         VALUES ($1, $2, $3, $4, $5, '{}'::jsonb, 'APPROVED') RETURNING id`,
        [type.id, type.workflow_id, siteId, h.ids.cfo, `push ${key}`],
      );
      docs[key] = d.rows[0].id as string;
    }
    // The status events the insert trigger wrote predate the mapping; restate them after it.
    await h.pool.query(
      `INSERT INTO document_status_events (document_id, revision, code) SELECT id, revision, 'APPROVED' FROM documents WHERE id = ANY($1::uuid[])`,
      [[docs.bnf, docs.rnf]],
    );
    await h.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    const calls = await h.pool.query(
      'SELECT document_id FROM integration_calls WHERE integration_id = $1 AND event = $2',
      [id, 'paper.push'],
    );
    expect(calls.rows.map((r) => r.document_id)).toEqual([docs.bnf]);
    expect(mapping.rows[0].id).toBeTruthy();
  });

  it('the owner pulls through their own link into its factory', async () => {
    const id = await boundConnection(h.sites.F1, tokens.employee!);
    const source = await h.call('POST', `/integrations/${id}/sources`, {
      token: tokens.employee!,
      body: { kind: 'odata', name: 'Invoices', serviceUrl: navBase, entitySet: "Company('BNF')/Purchase_Invoice", top: 10, keyField: 'No', headers: {} },
    });
    expect(source.status, JSON.stringify(source.body)).toBe(201);
    const sourceId = source.body.id as string;
    const type = (await h.pool.query('SELECT id, code FROM document_types ORDER BY created_at LIMIT 1')).rows[0];
    // The pull mapping may only raise a type granted to the owner.
    await h.pool.query(
      'INSERT INTO user_type_grants (user_id, doc_type_id, granted_by) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
      [h.ids.employee, type.id, h.ids.cfo],
    );
    const mapping = await h.call('POST', `/integrations/${id}/mappings`, {
      token: tokens.employee!,
      body: { targetKind: 'create_document', typeCode: type.code, siteId: h.sites.F1, createdByUserId: h.ids.employee, idempotencyField: 'No' },
    });
    expect(mapping.status, JSON.stringify(mapping.body)).toBe(201);
    const pulled = await h.call('POST', `/integrations/${id}/sources/${sourceId}/pull`, { token: tokens.employee! });
    expect(pulled.status, JSON.stringify(pulled.body)).toBe(201);
    expect(pulled.body.created).toBe(1);
    const call = await h.pool.query(
      `SELECT actor_user_id, owner_user_id, share_id FROM integration_calls
        WHERE integration_id = $1 AND event = 'odata.pull' AND state = 'delivered' ORDER BY created_at DESC LIMIT 1`,
      [id],
    );
    expect(call.rows[0].actor_user_id).toBe(h.ids.employee);
    expect(call.rows[0].owner_user_id).toBe(h.ids.employee);
    expect(call.rows[0].share_id).toBeNull();
    const paper = await h.pool.query('SELECT site_id FROM documents WHERE id = $1', [pulled.body.documents[0]]);
    expect(paper.rows[0].site_id).toBe(h.sites.F1);
  });
});

describe('paper hand-over names accounts and stays in the factory', () => {
  it('holder-only, same-factory active target, manager override recorded, trail shows it', async () => {
    const type = (await h.pool.query('SELECT id, workflow_id FROM document_types ORDER BY created_at LIMIT 1')).rows[0];
    const doc = await h.pool.query(
      `INSERT INTO documents (doc_type_id, workflow_id, site_id, creator_id, summary, payload, status)
       VALUES ($1, $2, $3, $4, 'transfer paper', '{}'::jsonb, 'IN_REVIEW') RETURNING id`,
      [type.id, type.workflow_id, h.sites.F1, h.ids.employee],
    );
    const docId = doc.rows[0].id as string;

    // First recording: the BNF employee hands it to the accountant (assigned to BNF too).
    const first = await h.call('POST', `/tracking/documents/${docId}/transfer`, {
      token: tokens.employee!,
      body: { userId: h.ids.accountant },
    });
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(first.body.holderUserId).toBe(h.ids.accountant);

    // The employee no longer holds it and is not a manager: refused.
    const stranger = await h.call('POST', `/tracking/documents/${docId}/transfer`, {
      token: tokens.employee!,
      body: { userId: h.ids.cfo },
    });
    expect(stranger.status).toBe(403);

    // The holder cannot hand it to somebody in the other factory.
    const crossFactory = await h.call('POST', `/tracking/documents/${docId}/transfer`, {
      token: tokens.accountant!,
      body: { userId: h.ids.employee2 },
    });
    expect(crossFactory.status).toBeGreaterThanOrEqual(400);

    // A manager moves it anyway, and that is an override on the record.
    const override = await h.call('POST', `/tracking/documents/${docId}/transfer`, {
      token: tokens.cfo!,
      body: { userId: h.ids.employee },
    });
    expect(override.status, JSON.stringify(override.body)).toBe(200);
    expect(override.body.holderUserId).toBe(h.ids.employee);

    const rows = await h.pool.query(
      'SELECT from_user_id, to_user_id, actor_id, override, site_id FROM paper_transfers WHERE document_id = $1 ORDER BY created_at',
      [docId],
    );
    expect(rows.rows).toHaveLength(2);
    expect(rows.rows[0]).toMatchObject({ from_user_id: null, to_user_id: h.ids.accountant, actor_id: h.ids.employee, override: false, site_id: h.sites.F1 });
    expect(rows.rows[1]).toMatchObject({ from_user_id: h.ids.accountant, to_user_id: h.ids.employee, actor_id: h.ids.cfo, override: true, site_id: h.sites.F1 });

    const trail = await h.call('GET', `/tracking/documents/${docId}/trail`, { token: tokens.cfo! });
    expect(trail.status).toBe(200);
    const transfers = trail.body.events.filter((e: { kind: string }) => e.kind === 'transfer');
    expect(transfers).toHaveLength(2);
    // A hand-over has no stage; it names who gave and who received, so the
    // trail line the apps print is never "transfer \u00b7 Stage null".
    for (const e of transfers) expect(e.step).toBeNull();
    expect(transfers[0].actor).toContain('\u2192');
    expect(transfers[1].actor).toContain('\u2192');
  });
});
