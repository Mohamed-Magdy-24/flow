import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => h?.stop());

const body = (site: string, summary: string) => ({
  typeCode: 'CDV',
  siteId: site,
  summary,
  amount: '10.00',
  currency: 'EGP',
  payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'idempotency' },
});

const create = (token: string, payload: unknown, key?: string) =>
  h.call('POST', '/documents', { token, body: payload, headers: key ? { 'idempotency-key': key } : {} });

async function documentCount(summary: string): Promise<number> {
  const r = await h.pool.query('SELECT count(*)::int AS n FROM documents WHERE summary = $1', [summary]);
  return r.rows[0].n as number;
}

describe('document creation with an Idempotency-Key', () => {
  it('replays the first 201 for a retry with the same key and body, creating one paper', async () => {
    const key = 'retry-key-0001';
    const first = await create(tokens.employee!, body(h.sites.F1, 'idem-replay'), key);
    expect(first.status).toBe(201);
    expect(first.headers?.['idempotency-replayed']).toBeUndefined();

    const retry = await create(tokens.employee!, body(h.sites.F1, 'idem-replay'), key);
    expect(retry.status).toBe(201);
    expect(retry.body).toEqual(first.body);
    expect(retry.headers?.['idempotency-replayed']).toBe('true');
    expect(await documentCount('idem-replay')).toBe(1);
  });

  it('refuses the same key with a different body instead of replaying the wrong paper', async () => {
    const key = 'reuse-key-0002';
    expect((await create(tokens.employee!, body(h.sites.F1, 'idem-first'), key)).status).toBe(201);
    const reused = await create(tokens.employee!, body(h.sites.F1, 'idem-second'), key);
    expect(reused.status).toBe(409);
    expect(reused.body.error.fields?.idempotencyKey).toBe('reused_with_different_request');
    expect(await documentCount('idem-second')).toBe(0);
  });

  it('scopes keys to the account: another person may use the same key for their own paper', async () => {
    const key = 'shared-key-0003';
    const mine = await create(tokens.employee!, body(h.sites.F1, 'idem-mine'), key);
    const theirs = await create(tokens.employee2!, body(h.sites.F2, 'idem-theirs'), key);
    expect(mine.status).toBe(201);
    expect(theirs.status).toBe(201);
    expect(theirs.body.id).not.toBe(mine.body.id);
    expect(theirs.headers?.['idempotency-replayed']).toBeUndefined();
  });

  it('creates one paper when the same key and body arrive concurrently', async () => {
    const key = 'concurrent-key-0004';
    const [a, b] = await Promise.all([
      create(tokens.employee!, body(h.sites.F1, 'idem-concurrent'), key),
      create(tokens.employee!, body(h.sites.F1, 'idem-concurrent'), key),
    ]);
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(a.body.id).toBe(b.body.id);
    expect(await documentCount('idem-concurrent')).toBe(1);
  });

  it('leaves the key free after a refused request, so a corrected retry succeeds', async () => {
    const key = 'corrected-key-0005';
    const refused = await create(tokens.employee!, { ...body(h.sites.F1, 'idem-corrected'), typeCode: 'NOPE' }, key);
    expect(refused.status).toBeGreaterThanOrEqual(400);
    const corrected = await create(tokens.employee!, body(h.sites.F1, 'idem-corrected'), key);
    expect(corrected.status).toBe(201);
    expect(await documentCount('idem-corrected')).toBe(1);
  });

  it('treats an expired key as new, even for a different body', async () => {
    const key = 'expired-key-0006';
    expect((await create(tokens.employee!, body(h.sites.F1, 'idem-before-expiry'), key)).status).toBe(201);
    await h.pool.query("UPDATE http_idempotency_keys SET expires_at = now() - interval '1 hour' WHERE idempotency_key = $1", [key]);
    const reused = await create(tokens.employee!, body(h.sites.F1, 'idem-after-expiry'), key);
    expect(reused.status).toBe(201);
    expect(reused.headers?.['idempotency-replayed']).toBeUndefined();
    expect(await documentCount('idem-after-expiry')).toBe(1);
  });

  it('refuses a malformed key and still creates without one exactly as before', async () => {
    const bad = await create(tokens.employee!, body(h.sites.F1, 'idem-bad-key'), 'has a space');
    expect(bad.status).toBe(422);
    expect(await documentCount('idem-bad-key')).toBe(0);

    const one = await create(tokens.employee!, body(h.sites.F1, 'idem-no-key'));
    const two = await create(tokens.employee!, body(h.sites.F1, 'idem-no-key'));
    expect(one.status).toBe(201);
    expect(two.status).toBe(201);
    expect(two.body.id).not.toBe(one.body.id);
  });
});

describe('liveness and readiness', () => {
  it('answers liveness without touching a dependency', async () => {
    const r = await h.call('GET', '/health');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ status: 'ok' });
  });

  it('reports readiness with each dependency check', async () => {
    const r = await h.call('GET', '/ready');
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('ready');
    expect(r.body.checks).toMatchObject({
      database: 'ok',
      migrations: 'ok',
      storage: 'ok',
      rateLimitStore: 'memory',
    });
    expect(['connected', 'reconnecting']).toContain(r.body.checks.realtime);
    expect(r.body.migrationsPending).toBeUndefined();
  });
});
