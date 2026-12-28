import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, withTransaction } from '../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../src/infrastructure/db/migrate.js';
import { assertRuntimeDbRole } from '../../src/infrastructure/db/runtime-role-check.js';
import { runAsSystem, runWithTenant } from '../../src/shared/tenant-context.js';

/**
 * RLS completion (migration 118) against a real PostgreSQL, connecting as
 * the least-privilege runtime role flow_app -- the only shape production
 * allows. Proves classification/FORCE on every public table, empty-context
 * fail-closed, bare pool.query context pinning, site scope incl. the
 * all-except form, future-table auto-classification, the secret-column
 * registry, and the runtime-role startup gate.
 */
const MIGRATIONS = path.resolve('migrations');
const SITE_A = '11111111-1111-1111-1111-111111111111';
const SITE_B = '22222222-2222-2222-2222-222222222222';
let pg: EmbeddedPostgres;
let owner: ReturnType<typeof createPool>;
let app: ReturnType<typeof createPool>;

beforeAll(async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'flow-pg-rls-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  pg = new EmbeddedPostgres({
    databaseDir: path.join(dir, 'data'), user: 'flow', password: 'flow-test', port,
    persistent: false, onLog: () => {}, onError: () => {},
    postgresFlags: ['-c', `unix_socket_directories=${dir}`],
  });
  await pg.initialise();
  await pg.start();
  owner = createPool(`postgres://flow:flow-test@localhost:${port}/postgres`);
  await runMigrations(owner, MIGRATIONS);
  await owner.query(`ALTER ROLE flow_app PASSWORD 'flow-app-test'`);
  app = createPool(`postgres://flow_app:flow-app-test@localhost:${port}/postgres`);
  // Probe tables are created after 118: the event trigger must classify them.
  await owner.query('CREATE TABLE public.rls_probe_site (id int PRIMARY KEY, site_id uuid)');
  await owner.query('CREATE TABLE public.rls_probe_plain (id int PRIMARY KEY, note text)');
  await owner.query('INSERT INTO public.rls_probe_site VALUES (1, $1), (2, $2), (3, NULL)', [SITE_A, SITE_B]);
  await owner.query(`INSERT INTO public.rls_probe_plain VALUES (1, 'x')`);
}, 180_000);

afterAll(async () => {
  await app?.end();
  await owner?.end();
  await pg?.stop();
});

const ids = async (sql: string): Promise<number[]> =>
  (await app.query<{ id: number }>(sql)).rows.map((r) => r.id).sort();

describe('classification of every public table', () => {
  it('enables and forces RLS with permissive + restrictive policies everywhere', async () => {
    const bad = (await owner.query<{ relname: string }>(`
      SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
         AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity
              OR coalesce(obj_description(c.oid), '') NOT LIKE '%rls:%'
              OR NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'flow_app_all' AND p.polpermissive)
              OR NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND NOT p.polpermissive)
              OR EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'tenant_isolation'))`)).rows;
    expect(bad).toEqual([]);
    const total = (await owner.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')`)).rows[0]?.n;
    expect(total ?? 0).toBeGreaterThan(100);
  });

  it('classifies tables created after the migration, and reclassifies on site_id', async () => {
    const probe = (await owner.query(
      `SELECT relrowsecurity, relforcerowsecurity, obj_description(oid) AS comment
         FROM pg_class WHERE relname = 'rls_probe_plain'`)).rows[0];
    expect(probe).toMatchObject({ relrowsecurity: true, relforcerowsecurity: true, comment: 'rls:context-required' });
    await owner.query('CREATE TABLE public.rls_probe_late (id int PRIMARY KEY)');
    await owner.query('ALTER TABLE public.rls_probe_late ADD COLUMN site_id uuid');
    const policies = (await owner.query<{ polname: string }>(
      `SELECT polname FROM pg_policy WHERE polrelid = 'public.rls_probe_late'::regclass ORDER BY 1`)).rows.map((r) => r.polname);
    expect(policies).toEqual(['flow_app_all', 'flow_site_scope_restrictive']);
    await owner.query('DROP TABLE public.rls_probe_late');
  });

  it('reads views with the caller rights, not the owner rights', async () => {
    const view = (await owner.query<{ reloptions: string[] }>(
      `SELECT reloptions FROM pg_class WHERE relname = 'site_usage'`)).rows[0];
    expect(view?.reloptions).toContain('security_invoker=true');
  });

  it('registers every secret-shaped column', async () => {
    const unregistered = (await owner.query<{ table_name: string; column_name: string }>(`
      SELECT c.table_name, c.column_name FROM information_schema.columns c
       WHERE c.table_schema = 'public'
         AND (c.column_name ~ '(password_hash|token_hash|code_hash|secret|sealed|cipher|lease_token)'
              OR c.column_name LIKE '%\\_hash' OR c.column_name = 'hash')
         AND coalesce(col_description((quote_ident(c.table_name))::regclass::oid,
               (SELECT attnum FROM pg_attribute
                 WHERE attrelid = (quote_ident(c.table_name))::regclass::oid AND attname = c.column_name)), '')
             NOT LIKE '%secret:%'`)).rows;
    expect(unregistered).toEqual([]);
  });
});

describe('empty context fails closed; bare pool.query is pinned', () => {
  it('sees nothing without a context, on site and non-site tables alike', async () => {
    expect(await ids('SELECT id FROM public.rls_probe_site')).toEqual([]);
    expect(await ids('SELECT id FROM public.rls_probe_plain')).toEqual([]);
    expect((await app.query('SELECT id FROM public.users')).rows).toEqual([]);
    expect((await app.query('SELECT name FROM public.schema_migrations')).rows).toEqual([]);
  });

  it('pins the tenant context on bare pool.query, not only in transactions', async () => {
    const seen = await runWithTenant({ userId: 'u1', siteIds: [SITE_A], roles: ['accountant'] },
      () => ids('SELECT id FROM public.rls_probe_site'));
    expect(seen).toEqual([1, 3]); // own site + global (NULL site) row
    const plain = await runWithTenant({ userId: 'u1', siteIds: [SITE_A] },
      () => ids('SELECT id FROM public.rls_probe_plain'));
    expect(plain).toEqual([1]);
    const inTx = await runWithTenant({ userId: 'u1', siteIds: [SITE_B] },
      () => withTransaction(app, async (tx) =>
        (await tx.query<{ id: number }>('SELECT id FROM public.rls_probe_site')).rows.map((r) => r.id).sort()));
    expect(inTx).toEqual([2, 3]);
  });

  it('honours the all-except site scope and the explicit system context', async () => {
    const except = await runWithTenant({ userId: 'u1', siteIds: 'all', excludedSiteIds: [SITE_B] },
      () => ids('SELECT id FROM public.rls_probe_site'));
    expect(except).toEqual([1, 3]);
    expect(await runAsSystem(() => ids('SELECT id FROM public.rls_probe_site'))).toEqual([1, 2, 3]);
  });

  it('refuses writes outside the pinned site scope', async () => {
    await expect(runWithTenant({ userId: 'u1', siteIds: [SITE_A] },
      () => app.query('INSERT INTO public.rls_probe_site VALUES (9, $1)', [SITE_B])))
      .rejects.toThrow(/row-level security/);
    await expect(app.query('INSERT INTO public.rls_probe_plain VALUES (9, $1)', ['y']))
      .rejects.toThrow(/row-level security/);
  });
});

describe('runtime role gate', () => {
  it('accepts flow_app and refuses the owner/superuser in production', async () => {
    await expect(assertRuntimeDbRole(app, 'DATABASE_URL', 'production')).resolves.toBeUndefined();
    await expect(assertRuntimeDbRole(owner, 'DATABASE_URL', 'production')).rejects.toThrow(/Refusing to start/);
  });

  it('refuses a runtime role that can SET ROLE into a privileged role', async () => {
    await owner.query('GRANT flow TO flow_app');
    try {
      await expect(assertRuntimeDbRole(app, 'DATABASE_URL', 'production')).rejects.toThrow(/SET ROLE/);
    } finally {
      await owner.query('REVOKE flow FROM flow_app');
    }
  });
});
