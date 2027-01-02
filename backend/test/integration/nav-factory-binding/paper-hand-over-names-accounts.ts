import { describe, expect, it } from 'vitest';
import { boundConnection, h, tokens, setCompanyAddress } from './setup.js';

describe('a factory-bound connection is a personal link', () => {
it('the push queue never queues the other factory\u2019s paper on a bound connection', async () => {
    const id = await boundConnection(h.value.sites.F1);
    const type = (await h.value.pool.query("SELECT id, code, workflow_id FROM document_types WHERE code = 'PR'")).rows[0];
    const mapping = await h.value.pool.query(
      `INSERT INTO integration_mappings (integration_id, target_kind, type_code, trigger_status_code, reference_field, target_entity_set, field_map, created_by_user_id)
       VALUES ($1, 'push_document', $2, 'APPROVED', 'nav_code', 'Purchase_Invoice', '{"document.summary":"Description"}'::jsonb, $3) RETURNING id`,
      [id, type.code, h.value.ids.cfo],
    );
    const docs: Record<string, string> = {};
    for (const [key, siteId] of [['bnf', h.value.sites.F1], ['rnf', h.value.sites.F2]] as const) {
      const d = await h.value.pool.query(
        `INSERT INTO documents (doc_type_id, workflow_id, site_id, creator_id, summary, payload, status)
         VALUES ($1, $2, $3, $4, $5, '{}'::jsonb, 'APPROVED') RETURNING id`,
        [type.id, type.workflow_id, siteId, h.value.ids.cfo, `push ${key}`],
      );
      docs[key] = d.rows[0].id as string;
    }
    // The status events the insert trigger wrote predate the mapping; restate them after it.
    await h.value.pool.query(
      `INSERT INTO document_status_events (document_id, revision, code) SELECT id, revision, 'APPROVED' FROM documents WHERE id = ANY($1::uuid[])`,
      [[docs.bnf, docs.rnf]],
    );
    await h.value.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    const calls = await h.value.pool.query(
      'SELECT document_id FROM integration_calls WHERE integration_id = $1 AND event = $2',
      [id, 'paper.push'],
    );
    expect(calls.rows.map((r) => r.document_id)).toEqual([docs.bnf]);
    expect(mapping.rows[0].id).toBeTruthy();
  });
it('the owner pulls through their own link into its factory', async () => {
    const approved = await setCompanyAddress();
    const id = await boundConnection(h.value.sites.F1, tokens.employee!);
    const source = await h.value.call('POST', `/integrations/${id}/sources`, {
      token: tokens.employee!,
      body: { kind: 'odata', name: 'Invoices', serviceUrl: approved, entitySet: "Company('BNF')/Purchase_Invoice", top: 10, keyField: 'No', headers: {}, authMode: 'basic', authUsername: 'employee.nav', secret: 'own-key' },
    });
    expect(source.status, JSON.stringify(source.body)).toBe(201);
    const sourceId = source.body.id as string;
    const type = (await h.value.pool.query("SELECT id, code FROM document_types WHERE code = 'PR'")).rows[0];
    // The pull mapping may only raise a type granted to the owner.
    await h.value.pool.query(
      'INSERT INTO user_type_grants (user_id, doc_type_id, granted_by) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
      [h.value.ids.employee, type.id, h.value.ids.cfo],
    );
    const mapping = await h.value.call('POST', `/integrations/${id}/mappings`, {
      token: tokens.employee!,
      body: { targetKind: 'create_document', typeCode: type.code, siteId: h.value.sites.F1, createdByUserId: h.value.ids.employee, idempotencyField: 'No' },
    });
    expect(mapping.status, JSON.stringify(mapping.body)).toBe(201);
    const pulled = await h.value.call('POST', `/integrations/${id}/sources/${sourceId}/pull`, { token: tokens.employee! });
    expect(pulled.status, JSON.stringify(pulled.body)).toBe(201);
    expect(pulled.body.created).toBe(1);
    const call = await h.value.pool.query(
      `SELECT actor_user_id, owner_user_id, share_id FROM integration_calls
        WHERE integration_id = $1 AND event = 'odata.pull' AND state = 'delivered' ORDER BY created_at DESC LIMIT 1`,
      [id],
    );
    expect(call.rows[0].actor_user_id).toBe(h.value.ids.employee);
    expect(call.rows[0].owner_user_id).toBe(h.value.ids.employee);
    expect(call.rows[0].share_id).toBeNull();
    const paper = await h.value.pool.query('SELECT site_id FROM documents WHERE id = $1', [pulled.body.documents[0]]);
    expect(paper.rows[0].site_id).toBe(h.value.sites.F1);
  });
});

describe('paper hand-over names accounts and stays in the factory', () => {
  it('holder-only, same-factory active target, manager override recorded, trail shows it', async () => {
    const type = (await h.value.pool.query("SELECT id, workflow_id FROM document_types WHERE code = 'PR'")).rows[0];
    const doc = await h.value.pool.query(
      `INSERT INTO documents (doc_type_id, workflow_id, site_id, creator_id, summary, payload, status)
       VALUES ($1, $2, $3, $4, 'transfer paper', '{}'::jsonb, 'IN_REVIEW') RETURNING id`,
      [type.id, type.workflow_id, h.value.sites.F1, h.value.ids.employee],
    );
    const docId = doc.rows[0].id as string;

    // First recording: the BNF employee hands it to the accountant (assigned to BNF too).
    const first = await h.value.call('POST', `/tracking/documents/${docId}/transfer`, {
      token: tokens.employee!,
      body: { userId: h.value.ids.accountant },
    });
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(first.body.holderUserId).toBe(h.value.ids.accountant);

    // The employee no longer holds it and is not a manager: refused.
    const stranger = await h.value.call('POST', `/tracking/documents/${docId}/transfer`, {
      token: tokens.employee!,
      body: { userId: h.value.ids.cfo },
    });
    expect(stranger.status).toBe(403);

    // The holder cannot hand it to somebody in the other factory.
    const crossFactory = await h.value.call('POST', `/tracking/documents/${docId}/transfer`, {
      token: tokens.accountant!,
      body: { userId: h.value.ids.employee2 },
    });
    expect(crossFactory.status).toBeGreaterThanOrEqual(400);

    // A manager moves it anyway, and that is an override on the record.
    const override = await h.value.call('POST', `/tracking/documents/${docId}/transfer`, {
      token: tokens.cfo!,
      body: { userId: h.value.ids.employee },
    });
    expect(override.status, JSON.stringify(override.body)).toBe(200);
    expect(override.body.holderUserId).toBe(h.value.ids.employee);

    const rows = await h.value.pool.query(
      'SELECT from_user_id, to_user_id, actor_id, override, site_id FROM paper_transfers WHERE document_id = $1 ORDER BY created_at',
      [docId],
    );
    expect(rows.rows).toHaveLength(2);
    expect(rows.rows[0]).toMatchObject({ from_user_id: null, to_user_id: h.value.ids.accountant, actor_id: h.value.ids.employee, override: false, site_id: h.value.sites.F1 });
    expect(rows.rows[1]).toMatchObject({ from_user_id: h.value.ids.accountant, to_user_id: h.value.ids.employee, actor_id: h.value.ids.cfo, override: true, site_id: h.value.sites.F1 });

    const trail = await h.value.call('GET', `/tracking/documents/${docId}/trail`, { token: tokens.cfo! });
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
