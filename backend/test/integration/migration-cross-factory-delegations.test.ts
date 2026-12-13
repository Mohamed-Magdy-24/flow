import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { expect, it } from 'vitest';
import { createPool } from '../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../src/infrastructure/db/migrate.js';
import { seedReference } from '../../src/infrastructure/db/seed.js';
import { seedDemoConfiguration } from '../fixtures/demo-configuration.js';
import { seedDemo } from '../../src/infrastructure/db/seed-demo.js';

/** Upgrade path: old data in the database before migrations 026 and 027 run. */
it('ends old cross-factory delegations and backfills audit factories without touching other rows', async () => {
  const pre = mkdtempSync(path.join(os.tmpdir(), 'flow-mig-pre-'));
  cpSync(path.resolve('migrations'), pre, { recursive: true });
  for (const f of ['026_audit_site_scope.sql', '027_end_cross_factory_delegations.sql']) rmSync(path.join(pre, f));
  const dir = await mkdtemp(path.join(os.tmpdir(), 'flow-mig-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const pg = new EmbeddedPostgres({ databaseDir: path.join(dir, 'data'), user: 'flow', password: 'x', port, persistent: false, onLog: () => {}, onError: () => {} });
  await pg.initialise();
  await pg.start();
  const pool = createPool(`postgres://flow:x@localhost:${port}/postgres`);
  try {
    await runMigrations(pool, pre);
    await seedReference(pool);
    await seedDemoConfiguration(pool);
    const ids = await seedDemo(pool, 'Correct-Horse-Battery-9', 'flow.test');
    const F1 = (await pool.query(`SELECT id FROM sites WHERE code = 'BNF'`)).rows[0].id;
    const mk = async (a: string, b: string) =>
      (await pool.query(`INSERT INTO delegations (delegator_id, delegate_id, starts_at, ends_at, created_by) VALUES ($1,$2,now()-interval '1 hour',now()+interval '1 day',$1) RETURNING id`, [a, b])).rows[0].id as string;
    const cross = await mk(ids.deptmanager!, ids.employee2!);
    const same = await mk(ids.deptmanager!, ids.factorymanager!);
    const both = await mk(ids.cfo!, ids.deptmanager2!);
    const audit = (e: string, id: string | null) =>
      pool.query(`INSERT INTO audit_log (actor_id, entity, entity_id, action, before, after, at, prev_hash, hash) VALUES (NULL,$1,$2,'legacy',NULL,NULL,now(),'p','h' || gen_random_uuid()::text)`, [e, id]);
    await audit('delegation', cross);
    await audit('session', ids.employee!);
    await audit('archive_policy', null);
    const before = (await pool.query('SELECT count(*)::int n FROM audit_log')).rows[0].n;
    await runMigrations(pool, path.resolve('migrations'));
    const d = (await pool.query('SELECT id, ends_at > now() AS active FROM delegations')).rows;
    const active = (id: string) => d.find((x) => x.id === id).active;
    expect([active(cross), active(same), active(both)]).toEqual([false, true, true]);
    expect((await pool.query('SELECT count(*)::int n FROM delegations')).rows[0].n).toBe(3);
    const a = (await pool.query(`SELECT entity, site_id FROM audit_log WHERE action = 'legacy'`)).rows;
    expect(a.find((r) => r.entity === 'delegation').site_id).toBe(F1);
    expect(a.find((r) => r.entity === 'session').site_id).toBeNull();
    expect(a.find((r) => r.entity === 'archive_policy').site_id).toBeNull();
    expect((await pool.query('SELECT count(*)::int n FROM audit_log')).rows[0].n).toBe(before);
    await expect(pool.query(`UPDATE audit_log SET action = 'y'`)).rejects.toThrow();
  } finally {
    await pool.end();
    await pg.stop();
  }
}, 180_000);
