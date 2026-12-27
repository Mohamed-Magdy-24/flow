import { describe, expect, it } from 'vitest';
import type { Principal } from '../../../src/domain/authorization.js';
import { startHarness } from '../harness.js';
import { h, connections, paperId, tokens } from './person-who-has-not-connected.js';

describe('stopping a connection', () => {
  it('is the owner decision, keeps the papers it produced, and says the reason on every waiting call', async () => {
    const queued = await h.value.services.integrations.enqueue(
      'document.approved',
      connections.accountant!,
      paperId.value,
      { document: { id: paperId.value } },
      null,
      (await h.value.services.users.loadPrincipal(h.value.pool, h.value.ids.accountant!)) as Principal,
    );
    expect(queued).toBe(1);

    const revoked = await h.value.call('POST', `/integrations/${connections.accountant}/revoke`, { token: tokens.accountant!, body: {} });
    expect(revoked.status).toBe(200);
    expect(revoked.body.stopped).toBe(1);

    const row = await h.value.pool.query('SELECT revoked_reason FROM integrations WHERE id = $1', [connections.accountant]);
    expect(row.rows[0].revoked_reason).toBe('owner_revoked');
    const call = await h.value.pool.query(`SELECT state, error FROM integration_calls WHERE integration_id = $1 AND event = 'document.approved'`, [connections.accountant]);
    expect(call.rows[0].state).toBe('dead');
    expect(call.rows[0].error).toBe('connection_revoked');

    // It is gone from every list and cannot be used again.
    expect((await h.value.call('GET', '/integrations/usable', { token: tokens.accountant! })).body.items).toEqual([]);
    const again = await h.value.call('POST', `/documents/${paperId.value}/integrations/${connections.accountant}/send`, { token: tokens.accountant! });
    expect(again.status).toBe(409);

    // The paper the connection sent is still there.
    const paper = await h.value.call('GET', `/documents/${paperId.value}`, { token: tokens.employee! });
    expect(paper.status).toBe(200);
  });
});

describe('what an incoming payload becomes', () => {
  it('is entered on the connection, counted, and can be taken away', async () => {
    const created = await h.value.call('POST', `/integrations/${connections.cfo}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'create_document', typeCode: 'PR', siteId: h.value.sites.F1, createdByUserId: h.value.ids.employee!, idempotencyField: 'eventId', requiredFields: ['eventId'], fieldMap: { summary: 'summary' } },
    });
    expect(created.status).toBe(201);
    const mappingId = created.body.id as string;

    const detail = await h.value.call('GET', `/integrations/${connections.cfo}`, { token: tokens.cfo! });
    expect(detail.body.mappings).toHaveLength(1);
    expect(detail.body.mappings[0]).toMatchObject({ targetKind: 'create_document', typeCode: 'PR', idempotencyField: 'eventId' });

    // The same mapping twice is a second mapping the webhook would never read.
    const twin = await h.value.call('POST', `/integrations/${connections.cfo}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'create_document', typeCode: 'PR', siteId: h.value.sites.F1, createdByUserId: h.value.ids.employee!, idempotencyField: 'other', requiredFields: [], fieldMap: {} },
    });
    expect(twin.status).toBe(409);
    // The count the card shows is the count the editor holds.
    const list = await h.value.call('GET', '/integrations', { token: tokens.cfo! });
    expect(list.body.items.find((i: { id: string }) => i.id === connections.cfo).mappings).toBe(1);

    // Somebody else cannot take it away.
    const refused = await h.value.call('DELETE', `/integrations/${connections.cfo}/mappings/${mappingId}`, { token: tokens.gm! });
    expect(refused.status).toBe(403);

    const gone = await h.value.call('DELETE', `/integrations/${connections.cfo}/mappings/${mappingId}`, { token: tokens.cfo! });
    expect(gone.status).toBe(204);
    const after = await h.value.call('GET', `/integrations/${connections.cfo}`, { token: tokens.cfo! });
    expect(after.body.mappings).toEqual([]);
    const again = await h.value.call('DELETE', `/integrations/${connections.cfo}/mappings/${mappingId}`, { token: tokens.cfo! });
    expect(again.status).toBe(404);
  });
});

describe('the log of one call', () => {
  it('shows the owner the payload and the answer, and shows an administrator neither', async () => {
    const principal = (await h.value.services.users.loadPrincipal(h.value.pool, h.value.ids.cfo!)) as Principal;
    const queued = await h.value.services.integrations.enqueue('document.approved', connections.cfo!, paperId.value, { document: { id: paperId.value }, note: 'payload-marker' }, null, principal);
    expect(queued).toBe(1);

    const mine = await h.value.call('GET', `/integrations/calls?integrationId=${connections.cfo}`, { token: tokens.cfo! });
    const row = mine.body.items.find((c: { event: string }) => c.event === 'document.approved');
    expect(row).toBeTruthy();
    expect(JSON.stringify(row.request)).toContain(paperId.value);
    expect(row).toHaveProperty('responseBody');

    // An administrator sees the line, not the paper's data inside it.
    const admin = await h.value.call('GET', `/integrations/calls?integrationId=${connections.cfo}`, { token: tokens.gm! });
    const foreign = admin.body.items.find((c: { id: string }) => c.id === row.id);
    expect(foreign).toBeTruthy();
    expect(foreign.mine).toBe(false);
    expect(foreign.request).toBeNull();
    expect(foreign.responseBody).toBeNull();
    expect(foreign.actor.name).toBe('Chadi CFO');
  });
});

describe('an installation with no key in its environment', () => {
  it('makes one on the first boot, so a person can save a secret straight away', async () => {
    const bare = await startHarness({ INTEGRATION_SECRET_KEY_FILE: `${process.env.FLOW_TEST_ATTACHMENTS_DIR ?? '/tmp/flow-test-attachments'}/no-env-key.key` });
    try {
      const cfo = await bare.login('cfo');
      const me = await bare.call('GET', '/me', { token: cfo });
      // The screen only warns where somebody deliberately removed the key; a first boot is not that.
      expect(me.body.integrations.sealingAvailable).toBe(true);
    } finally {
      await bare.stop();
    }
  }, 180_000);
});
