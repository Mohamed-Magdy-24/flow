import { describe, expect, it } from 'vitest';
import { h, webhooks, connections, tokens } from './per-user-connection-reaching-paper.js';

describe('a revoked token', () => {
  it('stops the very next call, not the next hour', async () => {
    const first = await h.value.call('POST', `/integrations/webhook/${webhooks.revoke!}`, { body: { eventId: 'rev-1', summary: 'Before the revoke' } });
    expect(first.status, 'the token works while it is live').toBe(202);
    const listed = await h.value.call('GET', `/integrations/${connections.revoke!}`, { token: tokens.cfo! });
    const tokenId = (listed.body as { tokens: { id: string; revokedAt: string | null }[] }).tokens.find((t) => t.revokedAt === null)!.id;
    const revoked = await h.value.call('DELETE', `/integrations/${connections.revoke!}/tokens/${tokenId}`, { token: tokens.cfo! });
    expect(revoked.status, 'the owner revokes it').toBe(204);

    const second = await h.value.call('POST', `/integrations/webhook/${webhooks.revoke!}`, { body: { eventId: 'rev-2', summary: 'After the revoke' } });
    expect(second.status, 'the next call is refused').toBe(409);
    expect(JSON.stringify(second.body), 'and it says the token was revoked').toContain('token_revoked');
    const after = await h.value.pool.query(`SELECT count(*)::int AS n FROM documents WHERE summary = 'After the revoke'`);
    expect(after.rows[0].n, 'nothing was written').toBe(0);

    // Stopping the whole connection is the same on the next call, with its own reason.
    const stopped = await h.value.call('POST', `/integrations/${connections.revoke!}/revoke`, { token: tokens.cfo!, body: {} });
    expect(stopped.status, 'the owner stops the connection').toBe(200);
    const third = await h.value.call('POST', `/integrations/webhook/${webhooks.revoke!}`, { body: { eventId: 'rev-3', summary: 'After the stop' } });
    expect(third.status, 'the call after the stop is refused').toBe(409);
    expect(JSON.stringify(third.body), 'and it says the connection was revoked').toContain('connection_revoked');
  }, 90_000);
});

describe('a limit that is reached', () => {
  it('refuses an oversized payload outright instead of storing part of it', async () => {
    const before = await h.value.pool.query(`SELECT count(*)::int AS n FROM integration_calls WHERE integration_id = $1`, [connections.limits!]);
    const huge = await h.value.call('POST', `/integrations/webhook/${webhooks.limits!}`, { body: { eventId: 'big-1', summary: 'x'.repeat(1_100_000) } });
    expect(huge.status, 'the body over the limit is refused').toBe(413);
    const after = await h.value.pool.query(`SELECT count(*)::int AS n FROM integration_calls WHERE integration_id = $1`, [connections.limits!]);
    expect(after.rows[0].n, 'no call row was written for it').toBe(before.rows[0].n);
    const made = await h.value.pool.query(`SELECT count(*)::int AS n FROM documents WHERE length(summary) > 1000`);
    expect(made.rows[0].n, 'nothing was stored, not even in part').toBe(0);
  }, 90_000);

  it('refuses an idempotency key too long to be told apart, instead of cutting it and calling the next event a duplicate', async () => {
    const shared = 'K'.repeat(200);
    const first = await h.value.call('POST', `/integrations/webhook/${webhooks.limits!}`, { body: { eventId: `${shared}-one`, summary: 'Long key one' } });
    const second = await h.value.call('POST', `/integrations/webhook/${webhooks.limits!}`, { body: { eventId: `${shared}-two`, summary: 'Long key two' } });
    expect(first.status, 'the first long key is refused too, and says why').toBe(422);
    expect(second.status, 'so is the second').toBe(422);
    const made = await h.value.pool.query(`SELECT count(*)::int AS n FROM documents WHERE summary IN ('Long key one','Long key two')`);
    expect(made.rows[0].n, 'neither event was turned into a paper').toBe(0);
  }, 90_000);

  it('refuses the request after the per-endpoint rate is used up', async () => {
    let refused = 0;
    let lastStatus = 0;
    for (let i = 0; i < 140; i += 1) {
      // Missing a required field: each of these is cheap, and the limiter counts it before the handler.
      const res = await h.value.call('POST', `/integrations/webhook/${webhooks.limits!}`, { body: { eventId: `rate-${i}` } });
      lastStatus = res.status;
      if (res.status === 429) {
        refused += 1;
        expect(JSON.stringify(res.body)).toContain('Rate limit');
        break;
      }
    }
    expect(refused, 'the limiter refuses instead of letting the burst through').toBeGreaterThan(0);
    expect(lastStatus, 'and the refusal is a 429, not a quiet drop').toBe(429);
  }, 120_000);
});
