import { describe, expect, it } from 'vitest';
import { ctx, tokens } from './setup.js';
import { runAsSystem } from '../../../src/shared/tenant-context.js';

describe('the outbound destination registry', () => {
  it('saving a source registers a pending destination and calls nothing', async () => {
    const made = await ctx.h.call('POST', `/integrations/${ctx.integrationId}/sources`, {
      token: tokens.cfo!,
      keepDestinationsPending: true,
      body: {
        kind: 'odata', name: 'Northwind', serviceUrl: `${ctx.base}/v4/orders`,
        entitySet: 'Orders', top: 10, keyField: 'id', headers: {},
      },
    });
    expect(made.status).toBe(201);
    ctx.sourceId = made.body.id;
    expect(made.body.destination.status).toBe('pending');
    ctx.destinationId = made.body.destination.id;

    const test = await ctx.h.call('POST', `/integrations/${ctx.integrationId}/sources/${ctx.sourceId}/test`, { token: tokens.cfo! });
    expect(test.body.ok).toBe(false);
    expect(test.body.message).toContain('pending administrator approval');
    const pull = await ctx.h.call('POST', `/integrations/${ctx.integrationId}/sources/${ctx.sourceId}/pull`, { token: tokens.cfo! });
    expect(pull.status).not.toBe(201);
    expect(ctx.hits).toBe(0);
  });

  it('only an integration administrator lists and decides', async () => {
    const denied = await ctx.h.call('GET', '/outbound-destinations', { token: tokens.employee! });
    expect(denied.status).toBe(403);
    const approveDenied = await ctx.h.call('POST', `/outbound-destinations/${ctx.destinationId}/approve`, {
      token: tokens.employee!, body: {},
    });
    expect(approveDenied.status).toBe(403);
    expect(ctx.hits).toBe(0);

    const list = await ctx.h.call('GET', '/outbound-destinations?status=pending', { token: tokens.cfo! });
    expect(list.status).toBe(200);
    const item = list.body.items.find((d: { id: string }) => d.id === ctx.destinationId);
    expect(item).toMatchObject({
      scheme: 'http', host: '127.0.0.1', basePath: '/v4/orders',
      status: 'pending', purpose: 'odata_source', allowPrivate: true,
    });
    expect(item.label).toBe(`${ctx.base}/v4/orders`);
  });

  it('approval lets the source call; revocation stops it again', async () => {
    // The CFO requested this destination, so the GM approves it: maker-checker forbids the
    // requester from clearing their own address.
    const approved = await ctx.h.call('POST', `/outbound-destinations/${ctx.destinationId}/approve`, {
      token: tokens.gm!, body: {},
    });
    expect(approved.status).toBe(200);
    expect(approved.body.status).toBe('approved');
    const pull = await ctx.h.call('POST', `/integrations/${ctx.integrationId}/sources/${ctx.sourceId}/pull`, { token: tokens.cfo! });
    expect(pull.status).toBe(201);
    expect(pull.body.records).toBe(1);
    expect(ctx.hits).toBeGreaterThan(0);

    const before = ctx.hits;
    const revoked = await ctx.h.call('POST', `/outbound-destinations/${ctx.destinationId}/revoke`, {
      token: tokens.cfo!, body: {},
    });
    expect(revoked.body.status).toBe('revoked');
    const test = await ctx.h.call('POST', `/integrations/${ctx.integrationId}/sources/${ctx.sourceId}/test`, { token: tokens.cfo! });
    expect(test.body.ok).toBe(false);
    expect(test.body.message).toContain('revoked');
    expect(ctx.hits).toBe(before);
  });

  it('an endpoint dispatch is held queued while pending, then sent after approval', async () => {
    const made = await ctx.h.call('POST', `/integrations/${ctx.integrationId}/endpoints`, {
      token: tokens.cfo!,
      keepDestinationsPending: true,
      body: { direction: 'outbound', url: `${ctx.base}/hook`, method: 'POST', headers: {}, timeoutMs: 5000 },
    });
    expect(made.status).toBe(201);
    expect(made.body.destination.status).toBe('pending');
    const endpointId = made.body.id;
    const call = await ctx.h.pool.query(
      `INSERT INTO integration_calls (integration_id, endpoint_id, direction, event, endpoint_url, request, state, next_attempt_at)
       VALUES ($1, $2, 'outbound', 'document.approved', $3, '{"event":"document.approved"}', 'pending', now())
       RETURNING id`,
      [ctx.integrationId, endpointId, `${ctx.base}/hook`],
    );
    const before = ctx.hits;
    const held = await runAsSystem(() => ctx.h.services.integrations.dispatchDue());
    expect(held.held).toBe(1);
    expect(ctx.hits).toBe(before);
    const row = await ctx.h.pool.query('SELECT state, attempt, error FROM integration_calls WHERE id = $1', [call.rows[0].id]);
    expect(row.rows[0].state).toBe('pending');
    expect(row.rows[0].error).toContain('pending administrator approval');

    await ctx.h.approvePendingDestinations(tokens.cfo!);
    await ctx.h.pool.query('UPDATE integration_calls SET next_attempt_at = now() WHERE id = $1', [call.rows[0].id]);
    const sent = await runAsSystem(() => ctx.h.services.integrations.dispatchDue());
    expect(sent.sent).toBe(1);
    expect(ctx.hits).toBe(before + 1);
  });

  it('a manual request keeps its note for the approver, and a re-request refreshes it', async () => {
    const made = await ctx.h.call('POST', '/outbound-destinations', {
      token: tokens.employee!, keepDestinationsPending: true,
      body: { url: `${ctx.base}/manual-note`, purpose: 'manual', note: 'NAV test server' },
    });
    expect(made.status).toBe(201);
    expect(made.body).toMatchObject({ status: 'pending', purpose: 'manual', note: 'NAV test server' });
    const again = await ctx.h.call('POST', '/outbound-destinations', {
      token: tokens.employee!, keepDestinationsPending: true,
      body: { url: `${ctx.base}/manual-note`, purpose: 'manual', note: 'NAV test server, port confirmed' },
    });
    expect(again.body.id).toBe(made.body.id);
    expect(again.body.note).toBe('NAV test server, port confirmed');
    const list = await ctx.h.call('GET', '/outbound-destinations?status=pending', { token: tokens.cfo! });
    expect(list.body.items.find((d: { id: string }) => d.id === made.body.id)?.note).toBe('NAV test server, port confirmed');
  });

  it('a mapping targetEntitySet cannot smuggle a path', async () => {
    const bad = await ctx.h.call('POST', `/integrations/${ctx.integrationId}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'push_document', typeCode: 'PR', targetEntitySet: '../Admin', fieldMap: {} },
    });
    expect(bad.status).toBe(422);
  });
});
