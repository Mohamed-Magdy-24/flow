import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;

beforeAll(async () => {
  h = await startHarness({ LIST_TOTAL_CAP: '3', PAGE_SIZE_DEFAULT: '2' });
  await h.pool.query(
    `INSERT INTO documents (doc_type_id, workflow_id, number, site_id, creator_id, status, summary)
     SELECT dt.id, dt.workflow_id, 'CAP-' || g, s.id, u.id, 'APPROVED', 'cap test ' || g
     FROM generate_series(1, 5) g
     CROSS JOIN LATERAL (SELECT id, workflow_id FROM document_types WHERE enabled ORDER BY code LIMIT 1) dt
     CROSS JOIN LATERAL (SELECT id FROM users WHERE email LIKE 'employee@%' LIMIT 1) u
     CROSS JOIN LATERAL (SELECT id FROM sites ORDER BY code LIMIT 1) s`,
  );
});
afterAll(async () => h.stop());

describe('list totals are capped', () => {
  it('counts up to the cap, says so, and stops paging once the offset passes the cap', async () => {
    const token = await h.login('cfo');
    const first = await h.call('GET', '/documents?scope=visible&page_size=2', { token });
    expect(first.status).toBe(200);
    expect(first.body.items).toHaveLength(2);
    expect(first.body.total).toBe(3);
    expect(first.body.totalCapped).toBe(true);
    const second = await h.call('GET', '/documents?scope=visible&page_size=2&page=2', { token });
    expect(second.body.items).toHaveLength(2);
    const beyond = await h.call('GET', '/documents?scope=visible&page_size=2&page=3', { token });
    expect(beyond.status).toBe(200);
    expect(beyond.body.items).toEqual([]);
  });

  it('reports an exact total when the matches are under the cap', async () => {
    const token = await h.login('cfo');
    const res = await h.call('GET', '/documents?scope=visible&q=CAP-1', { token });
    expect(res.body.total).toBe(1);
    expect(res.body.totalCapped).toBe(false);
  });
});
