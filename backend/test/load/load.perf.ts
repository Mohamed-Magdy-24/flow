/**
 * Load measurements + SLO gate. Run with `npm run test:load`; never part of the normal suite.
 *
 * This file used to only LOG timings, so `test:load` could never fail. It now also ASSERTS
 * service-level objectives (SLOs): the final test ("meets the SLO budgets") fails the run —
 * and therefore exits non-zero — when any budget is breached, and passes (exit 0) otherwise.
 *
 * Budgets (starting values, derived from what this harness measures: in-process requests
 * against embedded Postgres seeded at production-like scale — 20k users / 200k documents by
 * default — on CI-class hardware; tighten them once a recorded baseline exists):
 *
 *   p95 latency, per hot read operation (sequential rounds, see `time`):
 *     GET /notifications            ≤ 500 ms
 *     GET /documents, GET /inbox    ≤ 750 ms
 *     GET /dashboards/summary       ≤ 1000 ms  (aggregation over the full document set)
 *     any other measured read       ≤ 1000 ms  (default)
 *     POST /auth/login              ≤ 1500 ms  (argon2id verification dominates by design)
 *   Error rate: fraction of responses whose status differs from the expected one
 *     (200 for reads, 401 for the wrong-password login probe, 201/200 for the batch phases)
 *     must be 0 for the timed rounds and ≤ 1% for the concurrent batch phases.
 *   Throughput floors, at the highest concurrency phase (50):
 *     create document               ≥ 5 req/s
 *     list documents                ≥ 20 req/s
 *
 * Overrides (environment): LOAD_SLO_MAX_P95_MS caps every p95 budget (set it to 1 to prove
 * the gate fails), LOAD_SLO_MAX_ERROR_RATE, LOAD_SLO_MAX_BATCH_ERROR_RATE,
 * LOAD_SLO_MIN_CREATE_RPS, LOAD_SLO_MIN_LIST_RPS. Scale: LOAD_USERS, LOAD_DOCS, LOAD_ROUNDS.
 * The same budgets are summarised in docs/LOAD_SLO.md.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../integration/harness.js';

const USERS = Number(process.env.LOAD_USERS ?? 20_000);
const DOCS = Number(process.env.LOAD_DOCS ?? 200_000);
const ROUNDS = Number(process.env.LOAD_ROUNDS ?? 20);

const envNum = (v: string | undefined, def: number): number => {
  const n = Number(v);
  return v !== undefined && Number.isFinite(n) && n >= 0 ? n : def;
};

/** When set, caps every per-operation p95 budget (deliberate-breach proof: set to 1). */
const P95_CAP = process.env.LOAD_SLO_MAX_P95_MS === undefined ? undefined : envNum(process.env.LOAD_SLO_MAX_P95_MS, 0);
/** Max fraction of unexpected statuses tolerated in the timed rounds. Default: none. */
const MAX_ERROR_RATE = envNum(process.env.LOAD_SLO_MAX_ERROR_RATE, 0);
/** Max fraction of failed requests tolerated in the concurrent batch phases. Default: 1%. */
const MAX_BATCH_ERROR_RATE = envNum(process.env.LOAD_SLO_MAX_BATCH_ERROR_RATE, 0.01);
/** Throughput floors (req/s) for the highest-concurrency batch phase. */
const MIN_CREATE_RPS = envNum(process.env.LOAD_SLO_MIN_CREATE_RPS, 5);
const MIN_LIST_RPS = envNum(process.env.LOAD_SLO_MIN_LIST_RPS, 20);

const P95_BUDGETS: ReadonlyArray<{ match: RegExp; p95Ms: number }> = [
  { match: /^POST \/auth\/login/, p95Ms: 1500 },
  { match: /^GET \/dashboards\//, p95Ms: 1000 },
  { match: /^GET \/notifications/, p95Ms: 500 },
  { match: /^GET \//, p95Ms: 750 },
];
const P95_DEFAULT_MS = 1000;

const p95BudgetFor = (label: string): number => {
  const base = P95_BUDGETS.find((b) => b.match.test(label))?.p95Ms ?? P95_DEFAULT_MS;
  return P95_CAP === undefined ? base : Math.min(base, P95_CAP);
};

let h: Harness;
const rows: string[] = [];
const sloRows: string[] = [];
const violations: string[] = [];

function checkP95(label: string, p95Ms: number): void {
  const budget = p95BudgetFor(label);
  const ok = p95Ms <= budget;
  sloRows.push(`${label.padEnd(44)} p95=${p95Ms.toFixed(1)}ms budget=${budget}ms ${ok ? 'OK' : 'BREACH'}`);
  if (!ok) violations.push(`${label}: p95 ${p95Ms.toFixed(1)}ms exceeds budget ${budget}ms`);
}

function checkErrorRate(label: string, unexpected: number, total: number, ceiling: number): void {
  const rate = total === 0 ? 0 : unexpected / total;
  const ok = rate <= ceiling;
  sloRows.push(`${label.padEnd(44)} error-rate=${(rate * 100).toFixed(1)}% ceiling=${(ceiling * 100).toFixed(1)}% ${ok ? 'OK' : 'BREACH'}`);
  if (!ok) violations.push(`${label}: error rate ${(rate * 100).toFixed(1)}% exceeds ceiling ${(ceiling * 100).toFixed(1)}% (${unexpected}/${total} unexpected statuses)`);
}

function checkThroughput(label: string, reqPerSec: number, floor: number): void {
  const ok = reqPerSec >= floor;
  sloRows.push(`${label.padEnd(44)} throughput=${reqPerSec.toFixed(0)} req/s floor=${floor} req/s ${ok ? 'OK' : 'BREACH'}`);
  if (!ok) violations.push(`${label}: throughput ${reqPerSec.toFixed(0)} req/s below floor ${floor} req/s`);
}

async function seed(): Promise<void> {
  const p = h.pool;
  const t0 = Date.now();
  const hash = (await p.query("SELECT password_hash FROM users WHERE email LIKE 'employee@%'")).rows[0].password_hash as string;
  await p.query(
    `INSERT INTO users (email, full_name, department_id, default_site_id, password_hash)
     SELECT 'load' || g || '@load.test', 'Load User ' || g, d.id, d.site_id, $2
     FROM generate_series(1, $1::int) g
     CROSS JOIN LATERAL (SELECT id, site_id FROM departments ORDER BY id LIMIT 1) d`,
    [USERS, hash],
  );
  await p.query(`INSERT INTO user_roles (user_id, role_id) SELECT u.id, r.id FROM users u, roles r WHERE u.email LIKE 'load%@load.test' AND r.code = 'standard_user'`);
  await p.query(`INSERT INTO user_sites (user_id, site_id, is_default) SELECT u.id, u.default_site_id, true FROM users u WHERE u.email LIKE 'load%@load.test'`);
  await p.query(
    `INSERT INTO documents (doc_type_id, workflow_id, number, site_id, department_id, creator_id, status, current_step, amount, currency, summary, payload, submitted_at, created_at, updated_at)
     SELECT dt.id, dt.workflow_id, 'LD-' || g, u.default_site_id, u.department_id, u.id,
            (ARRAY['IN_REVIEW','IN_REVIEW','APPROVED','APPROVED','RETURNED','CANCELLED','DRAFT'])[1 + g % 7],
            CASE WHEN g % 7 < 2 THEN 1 END, (g % 5000) + 0.5, 'EGP', 'Payment request number ' || g || ' for supplier ' || (g % 977),
            '{}'::jsonb, now() - (g || ' minutes')::interval, now() - (g || ' minutes')::interval, now() - ((g / 2) || ' minutes')::interval
     FROM generate_series(1, $1::int) g
     CROSS JOIN LATERAL (SELECT id, workflow_id FROM document_types WHERE enabled ORDER BY code LIMIT 1) dt
     CROSS JOIN LATERAL (SELECT id, default_site_id, department_id FROM users WHERE email = 'load' || (1 + g % $2::int) || '@load.test') u`,
    [DOCS, USERS],
  );
  await p.query(
    `INSERT INTO step_instances (document_id, step_no, revision, assigned_at)
     SELECT id, 1, 1, updated_at FROM documents WHERE status = 'IN_REVIEW' AND number LIKE 'LD-%'`,
  );
  await p.query(
    `INSERT INTO notifications (user_id, document_id, event, payload)
     SELECT creator_id, id, 'document.approved', '{}'::jsonb FROM documents WHERE number LIKE 'LD-%' AND status = 'APPROVED'`,
  );
  await p.query('ANALYZE');
  rows.push(`seeded ${USERS} users, ${DOCS} documents in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

async function time(label: string, fn: () => Promise<{ status: number }>, expectStatus = 200): Promise<void> {
  const ms: number[] = [];
  let status = 0;
  let unexpected = 0;
  for (let i = 0; i < ROUNDS; i++) {
    const t = performance.now();
    status = (await fn()).status;
    ms.push(performance.now() - t);
    if (status !== expectStatus) unexpected++;
  }
  ms.sort((a, b) => a - b);
  const pct = (q: number) => ms[Math.min(ms.length - 1, Math.floor(q * ms.length))]!;
  rows.push(`${label.padEnd(44)} status=${status} p50=${pct(0.5).toFixed(1)}ms p95=${pct(0.95).toFixed(1)}ms max=${ms[ms.length - 1]!.toFixed(1)}ms`);
  checkP95(label, pct(0.95));
  checkErrorRate(label, unexpected, ROUNDS, MAX_ERROR_RATE);
}

describe('load', () => {
  beforeAll(async () => {
    h = await startHarness();
    await seed();
  }, 3_600_000);
  afterAll(async () => {
    await h.stop();
    console.log('\n' + rows.join('\n'));
  });

  it('measures hot endpoints', async () => {
    const emp = await h.login('employee');
    const cfo = await h.login('cfo');
    const admin = await h.login('accountsadmin');
    await time('GET /documents (employee, mine)', () => h.call('GET', '/documents', { token: emp }));
    await time('GET /documents scope=visible (cfo)', () => h.call('GET', '/documents?scope=visible', { token: cfo }));
    await time('GET /documents scope=visible page 500 (cfo)', () => h.call('GET', '/documents?scope=visible&page=500', { token: cfo }));
    await time('GET /documents q=supplier 77 (cfo)', () => h.call('GET', '/documents?scope=visible&q=supplier%2077', { token: cfo }));
    await time('GET /documents status=APPROVED (cfo)', () => h.call('GET', '/documents?scope=visible&status=APPROVED', { token: cfo }));
    await time('GET /inbox (cfo)', () => h.call('GET', '/inbox', { token: cfo }));
    await time('GET /inbox (accounts admin)', () => h.call('GET', '/inbox', { token: admin }));
    await time('GET /dashboards/summary (cfo)', () => h.call('GET', '/dashboards/summary', { token: cfo }));
    await time('GET /notifications (employee)', () => h.call('GET', '/notifications', { token: emp }));
    // Wrong-password login is expected to be rejected: 401 is the success signal here.
    await time('POST /auth/login', () => h.call('POST', '/auth/login', { body: { email: 'load5@load.test', password: 'wrong-password-123' } }), 401);
  });

  it('measures concurrent writes and reads', async () => {
    const emp = await h.login('employee');
    const cfo = await h.login('cfo');
    const create = () =>
      h.call('POST', '/documents', {
        token: emp,
        body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'load create', amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'load' } },
      });
    for (const concurrency of [1, 10, 50]) {
      const total = 100;
      const t = performance.now();
      let ok = 0;
      for (let done = 0; done < total; done += concurrency) {
        const batch = await Promise.all(Array.from({ length: Math.min(concurrency, total - done) }, create));
        ok += batch.filter((r) => r.status === 201).length;
      }
      const s = (performance.now() - t) / 1000;
      const rps = total / s;
      rows.push(`create document, concurrency ${String(concurrency).padEnd(3)} ${ok}/${total} ok, ${rps.toFixed(0)} req/s`);
      checkErrorRate(`create document, concurrency ${concurrency}`, total - ok, total, MAX_BATCH_ERROR_RATE);
      if (concurrency === 50) checkThroughput('create document, concurrency 50', rps, MIN_CREATE_RPS);
    }
    for (const concurrency of [10, 50]) {
      const total = 200;
      const t = performance.now();
      let ok = 0;
      for (let done = 0; done < total; done += concurrency) {
        const batch = await Promise.all(Array.from({ length: Math.min(concurrency, total - done) }, () => h.call('GET', '/documents?scope=visible', { token: cfo })));
        ok += batch.filter((r) => r.status === 200).length;
      }
      const s = (performance.now() - t) / 1000;
      const rps = total / s;
      rows.push(`list documents, concurrency ${String(concurrency).padEnd(3)} ${ok}/${total} ok, ${rps.toFixed(0)} req/s`);
      checkErrorRate(`list documents, concurrency ${concurrency}`, total - ok, total, MAX_BATCH_ERROR_RATE);
      if (concurrency === 50) checkThroughput('list documents, concurrency 50', rps, MIN_LIST_RPS);
    }
  });

  it('meets the SLO budgets (gate)', () => {
    console.log('\nSLO summary:\n' + sloRows.join('\n'));
    expect(violations, `SLO budget breaches:\n${violations.join('\n')}`).toEqual([]);
  });
});
