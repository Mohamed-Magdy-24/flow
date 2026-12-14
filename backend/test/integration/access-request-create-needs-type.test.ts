import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A request that grants create without naming a type cannot be granted, and the refusal has to be readable.
 *
 * The grant builds an access rule whose action is documents.create, the guard refuses a rule that names no
 * type, and that refusal used to reach the approver as a 500 - "Something went wrong on our side" - with the
 * request left pending and nothing granted. It is now refused before any write, in the guard's own words.
 */
let h: Harness;
let requesters: string[];

describe('approving an access request that grants create with no type', () => {
  beforeAll(async () => {
    h = await startHarness();
    requesters = (await h.pool.query("SELECT id FROM users WHERE email LIKE '%@flow.test' ORDER BY email LIMIT 6")).rows.map((r) => r.id as string);
    await h.pool.query('DELETE FROM access_requests WHERE user_id = ANY($1)', [requesters]);
  }, 600_000);

  afterAll(async () => { await h?.stop(); });

  it('answers 422 in the guard words, not 500, and leaves the request pending', async () => {
    const created = await h.pool.query(
      `INSERT INTO access_requests (user_id, reason, role_codes, type_codes, site_ids, capability_keys)
       VALUES ($1, 'I need to raise documents', '{}', '{}', '{}', ARRAY['documents.create']) RETURNING id`,
      [requesters[0]],
    );
    const id = created.rows[0].id as string;
    const cfo = await h.login('cfo');
    const r = await h.call('POST', `/access-requests/${id}/approve`, { token: cfo, body: {} });
    console.log('approve ->', r.status, JSON.stringify(r.body).slice(0, 240));
    expect(r.status).toBe(422);
    expect(JSON.stringify(r.body)).toContain('granted by giving the account a document type');
    const after = await h.pool.query('SELECT status FROM access_requests WHERE id = $1', [id]);
    expect(after.rows[0].status).toBe('pending');
  }, 600_000);

  it('refuses it the same way when the request names a type, because the grant cannot carry one', async () => {
    const type = (await h.pool.query('SELECT code FROM document_types WHERE enabled ORDER BY code LIMIT 1')).rows[0].code as string;
    const created = await h.pool.query(
      `INSERT INTO access_requests (user_id, reason, role_codes, type_codes, site_ids, capability_keys)
       VALUES ($1, 'I need to raise documents', '{}', ARRAY[$2], '{}', ARRAY['documents.create']) RETURNING id`,
      [requesters[1] ?? requesters[0], type],
    );
    const id = created.rows[0].id as string;
    const cfo = await h.login('cfo');
    const r = await h.call('POST', `/access-requests/${id}/approve`, { token: cfo, body: {} });
    console.log('approve with a type ->', r.status, JSON.stringify(r.body).slice(0, 160));
    // Measured on the tree: naming a type does not help, because the rule the grant builds is factory-wide.
    expect(r.status).toBe(422);
  }, 600_000);
});
