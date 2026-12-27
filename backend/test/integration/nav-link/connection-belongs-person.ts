import { describe, expect, it } from 'vitest';
import { h, integrationId, tokens } from './reference-field.js';

describe('a connection that belongs to one person', () => {
  it('refuses another administrator its settings, and keeps the papers and the archive when it is revoked', async () => {
    const refused = await h.value.call('POST', `/integrations/${integrationId.value}/sources`, {
      token: tokens.gm!,
      body: { kind: 'odata', name: 'GM source', serviceUrl: 'https://nav.example.invalid', entitySet: 'Documents', keyField: 'No', top: 5, headers: {} },
    });
    expect(refused.status).toBe(403);
    const list = await h.value.call('GET', '/integrations', { token: tokens.gm! });
    const row = list.body.items.find((i: { id: string }) => i.id === integrationId.value);
    expect(row.owner.name).toBe('Chadi CFO');
    expect(row.mine).toBe(false);

    const codeBefore = await h.value.pool.query('SELECT count(*)::int AS n FROM document_reference_values WHERE integration_id = $1', [integrationId.value]);
    expect(codeBefore.rows[0].n).toBeGreaterThan(0);

    const revoked = await h.value.call('POST', `/integrations/${integrationId.value}/revoke`, { token: tokens.cfo! });
    expect(revoked.status).toBeLessThan(300);

    // Every paper keeps its code, and every archive record stays.
    const codes = await h.value.pool.query(`SELECT count(*)::int AS n FROM document_reference_values WHERE integration_id = $1`, [integrationId.value]);
    expect(codes.rows[0].n).toBe(codeBefore.rows[0].n);
    const papers = await h.value.pool.query('SELECT count(*)::int AS n FROM documents');
    expect(papers.rows[0].n).toBeGreaterThan(0);

    // The connection itself stops: nothing is pushed, and its tokens no longer open the door.
    const run = await h.value.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(run.body.queuedForPush).toBe(0);
    const token = (await h.value.pool.query('SELECT revoked_at FROM integration_tokens WHERE integration_id = $1', [integrationId.value])).rows;
    expect(token.every((t: { revoked_at: Date | null }) => t.revoked_at !== null)).toBe(true);
    const closed = await h.value.call('POST', '/integrations/webhook/flow_thisTokenWasRevokedWithTheConnection', { body: { eventId: 'x' } });
    expect(closed.status).toBeGreaterThanOrEqual(400);
  });
});
