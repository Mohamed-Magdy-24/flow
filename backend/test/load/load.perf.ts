import { afterAll, beforeAll, describe, it } from 'vitest';
import { startHarness, type Harness } from '../integration/harness.js';

const USERS = Number(process.env.LOAD_USERS ?? 20_000);
const DOCS = Number(process.env.LOAD_DOCS ?? 200_000);
const ROUNDS = Number(process.env.LOAD_ROUNDS ?? 20);

let h: Harness;
const rows: string[] = [];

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

async function time(label: string, fn: () => Promise<{ status: number }>): Promise<void> {
  const ms: number[] = [];
  let status = 0;
  for (let i = 0; i < ROUNDS; i++) {
    const t = performance.now();
    status = (await fn()).status;
    ms.push(performance.now() - t);
  }
  ms.sort((a, b) => a - b);
  const pct = (q: number) => ms[Math.min(ms.length - 1, Math.floor(q * ms.length))]!.toFixed(1);
  rows.push(`${label.padEnd(44)} status=${status} p50=${pct(0.5)}ms p95=${pct(0.95)}ms max=${ms[ms.length - 1]!.toFixed(1)}ms`);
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
    await time('POST /auth/login', () => h.call('POST', '/auth/login', { body: { email: 'load5@load.test', password: 'wrong-password-123' } }));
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
      rows.push(`create document, concurrency ${String(concurrency).padEnd(3)} ${ok}/${total} ok, ${(total / s).toFixed(0)} req/s`);
    }
    for (const concurrency of [10, 50]) {
      const total = 200;
      const t = performance.now();
      let ok = 0;
      for (let done = 0; done < total; done += concurrency) {
        const batch = await Promise.all(Array.from({ length: Math.min(concurrency, total - done) }, () => h.call('GET', '/documents?scope=visible', { token: cfo })));
        ok += batch.filter((r) => r.status === 200).length;
      }
      rows.push(`list documents, concurrency ${String(concurrency).padEnd(3)} ${ok}/${total} ok, ${(total / ((performance.now() - t) / 1000)).toFixed(0)} req/s`);
    }
  });
});
