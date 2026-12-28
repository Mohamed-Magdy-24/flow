import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../src/infrastructure/db/migrate.js';
import { runAsSystem, runWithTenant } from '../../src/shared/tenant-context.js';
import { IntegrationSecret, secretKeyFrom } from '../../src/infrastructure/security/integration-secret.js';
import { maskedHeadersForDto, type SealedHeadersRow } from '../../src/domain/sealed-headers.js';
import { resolveSealedHeaders, sweepLegacyHeaders } from '../../src/application/sealed-headers-store.js';

/**
 * Header sealing (migration 122) against real PostgreSQL as flow_app,
 * starting from a pre-122 database holding plaintext header values:
 * the columns leave the runtime role's SELECT reach, plaintext writes
 * are refused by trigger, accessors fail closed outside their context,
 * and legacy rows are sealed on read / by the system sweep.
 */
const SITE = '11111111-1111-1111-1111-111111111111';
const OWNER = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const sealer = new IntegrationSecret(secretKeyFrom('headers-sealing-test-key-0123456'));
let pg: EmbeddedPostgres;
let owner: ReturnType<typeof createPool>;
let app: ReturnType<typeof createPool>;
let integrationId: string;
let endpointId: string;
let sourceId: string;

beforeAll(async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'flow-pg-headers-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  pg = new EmbeddedPostgres({
    databaseDir: path.join(dir, 'data'), user: 'flow', password: 'flow-test', port,
    persistent: false, onLog: () => {}, onError: () => {},
    postgresFlags: ['-c', `unix_socket_directories=${dir}`],
  });
  await pg.initialise();
  await pg.start();
  owner = createPool(`postgres://flow:flow-test@localhost:${port}/postgres`);
  // Pre-122 schema first, so the rows below are genuine legacy plaintext.
  const pre122 = path.join(dir, 'migrations');
  await cp(path.resolve('migrations'), pre122, { recursive: true });
  await rm(path.join(pre122, '122_headers_sealing.sql'));
  await rm(path.join(pre122, '123_stage_permissions.sql'));
  await runMigrations(owner, pre122);
  await owner.query(`ALTER ROLE flow_app PASSWORD 'flow-app-test'`);
  app = createPool(`postgres://flow_app:flow-app-test@localhost:${port}/postgres`);
  await owner.query('INSERT INTO sites (id, code, name_en, name_ar) VALUES ($1, $2, $3, $3)', [SITE, 'BNF', 'Factory']);
  await owner.query(
    `INSERT INTO users (id, email, full_name, password_hash) VALUES
       ($1, 'a@flow.test', 'A', 'hash-a'), ($2, 'b@flow.test', 'B', 'hash-b')`, [OWNER, OTHER]);
  const integration = await owner.query<{ id: string }>(
    `INSERT INTO integrations (code, name_en, name_ar, owner_user_id)
     VALUES ('erp', 'ERP', 'ERP', $1) RETURNING id`, [OWNER]);
  integrationId = integration.rows[0]!.id;
  const endpoint = await owner.query<{ id: string }>(
    `INSERT INTO integration_endpoints (integration_id, direction, url, headers, owner_user_id)
     VALUES ($1, 'outbound', 'https://erp.example.com/hook', $2::jsonb, $3) RETURNING id`,
    [integrationId, JSON.stringify({ authorization: 'Bearer legacy-endpoint-token', 'x-tenant': 'bnf' }), OWNER]);
  endpointId = endpoint.rows[0]!.id;
  const source = await owner.query<{ id: string }>(
    `INSERT INTO integration_sources (integration_id, name, service_url, entity_set, headers, owner_user_id)
     VALUES ($1, 'NAV', 'https://nav.example.com/OData', 'Invoices', $2::jsonb, $3) RETURNING id`,
    [integrationId, JSON.stringify({ 'x-api-key': 'legacy-source-key' }), OWNER]);
  sourceId = source.rows[0]!.id;
  await owner.query(
    `INSERT INTO integration_shares (integration_id, subject_kind, subject_user_id, shared_by_user_id)
     VALUES ($1, 'user', $2, $3)`, [integrationId, OTHER, OWNER]);
  // Now the upgrade under test.
  await owner.query(await readFile(path.resolve('migrations/122_headers_sealing.sql'), 'utf8'));
}, 180_000);

afterAll(async () => {
  await app?.end();
  await owner?.end();
  await pg?.stop();
});

const sealedRow = async (fn: string, id: string): Promise<SealedHeadersRow | null> =>
  (await app.query<{ r: SealedHeadersRow | null }>(`SELECT ${fn}($1) AS r`, [id])).rows[0]?.r ?? null;

describe('header columns are write-only for flow_app', () => {
  it('no SELECT on headers/headers_cipher, SELECT * refused, writes kept', async () => {
    for (const table of ['integration_endpoints', 'integration_sources']) {
      for (const column of ['headers', 'headers_cipher']) {
        const r = await owner.query<{ sel: boolean; ins: boolean; upd: boolean }>(
          `SELECT has_column_privilege('flow_app', $1, $2, 'SELECT') AS sel,
                  has_column_privilege('flow_app', $1, $2, 'INSERT') AS ins,
                  has_column_privilege('flow_app', $1, $2, 'UPDATE') AS upd`,
          [`public.${table}`, column]);
        expect(r.rows[0], `${table}.${column}`).toEqual({ sel: false, ins: true, upd: true });
      }
    }
    await runAsSystem(async () => {
      await expect(app.query('SELECT headers FROM integration_endpoints')).rejects.toThrow(/permission denied/);
      await expect(app.query('SELECT headers_cipher FROM integration_sources')).rejects.toThrow(/permission denied/);
      await expect(app.query('SELECT * FROM integration_endpoints')).rejects.toThrow(/permission denied/);
      const ok = await app.query('SELECT id, url FROM integration_endpoints WHERE id = $1', [endpointId]);
      expect(ok.rows).toHaveLength(1);
    });
  });

  it('plaintext header writes are refused by trigger, masked names are not', async () => {
    await runAsSystem(async () => {
      await expect(app.query(
        `INSERT INTO integration_endpoints (integration_id, direction, headers, owner_user_id)
         VALUES ($1, 'outbound', '{"authorization":"Bearer x"}'::jsonb, $2)`, [integrationId, OWNER]))
        .rejects.toThrow(/plaintext header values are refused/);
      await expect(app.query(
        `UPDATE integration_sources SET headers = '{"x-api-key":"y"}'::jsonb WHERE id = $1`, [sourceId]))
        .rejects.toThrow(/plaintext header values are refused/);
    });
  });

  it('a later ALTER TABLE cannot re-grant the header columns', async () => {
    await owner.query('ALTER TABLE integration_endpoints ADD COLUMN headers_probe_note text');
    try {
      const r = await owner.query<{ sel_headers: boolean; sel_cipher: boolean; sel_new: boolean }>(
        `SELECT has_column_privilege('flow_app', 'public.integration_endpoints', 'headers', 'SELECT') AS sel_headers,
                has_column_privilege('flow_app', 'public.integration_endpoints', 'headers_cipher', 'SELECT') AS sel_cipher,
                has_column_privilege('flow_app', 'public.integration_endpoints', 'headers_probe_note', 'SELECT') AS sel_new`);
      expect(r.rows[0]).toEqual({ sel_headers: false, sel_cipher: false, sel_new: true });
    } finally {
      await owner.query('ALTER TABLE integration_endpoints DROP COLUMN headers_probe_note');
    }
  });
});

describe('accessors fail closed and legacy plaintext is migrated', () => {
  it('endpoint headers answer to system/owner only; DTO masking hides legacy values', async () => {
    const asOwner = await runWithTenant({ userId: OWNER, siteIds: [SITE] },
      () => sealedRow('flow_endpoint_headers_sealed', endpointId));
    expect(maskedHeadersForDto(asOwner)).toEqual({ authorization: '•••', 'x-tenant': '•••' });
    // A share on the connection does not carry endpoint headers.
    expect(await runWithTenant({ userId: OTHER, siteIds: [SITE] },
      () => sealedRow('flow_endpoint_headers_sealed', endpointId))).toBeNull();
    expect(await sealedRow('flow_endpoint_headers_sealed', endpointId)).toBeNull();
    // Source headers follow the source-secret reach: a live share may use them.
    const asShare = await runWithTenant({ userId: OTHER, siteIds: [SITE] },
      () => sealedRow('flow_source_headers_sealed', sourceId));
    expect(maskedHeadersForDto(asShare)).toEqual({ 'x-api-key': '•••' });
  });

  it('seal-on-read migrates the endpoint row and returns the real map to the call path', async () => {
    const headers = await runWithTenant({ userId: OWNER, siteIds: [SITE] }, async () => {
      const row = await sealedRow('flow_endpoint_headers_sealed', endpointId);
      return resolveSealedHeaders(app, sealer, 'integration_endpoints', endpointId, row);
    });
    expect(headers).toEqual({ authorization: 'Bearer legacy-endpoint-token', 'x-tenant': 'bnf' });
    const stored = await owner.query<{ headers: unknown; headers_cipher: string }>(
      'SELECT headers, headers_cipher FROM integration_endpoints WHERE id = $1', [endpointId]);
    expect(stored.rows[0]?.headers).toEqual({ authorization: '•••', 'x-tenant': '•••' });
    expect(stored.rows[0]?.headers_cipher).not.toContain('legacy-endpoint-token');
    expect(JSON.parse(sealer.open(stored.rows[0]!.headers_cipher)!)).toEqual(headers);
  });

  it('the system sweep seals the remaining legacy source; a user sweep sees nothing', async () => {
    expect(await runWithTenant({ userId: OWNER, siteIds: [SITE] },
      () => sweepLegacyHeaders(app, sealer))).toBe(0);
    expect(await runAsSystem(() => sweepLegacyHeaders(app, sealer))).toBe(1);
    expect(await runAsSystem(() => sweepLegacyHeaders(app, sealer))).toBe(0);
    const stored = await owner.query<{ headers: unknown; headers_cipher: string }>(
      'SELECT headers, headers_cipher FROM integration_sources WHERE id = $1', [sourceId]);
    expect(stored.rows[0]?.headers).toEqual({ 'x-api-key': '•••' });
    expect(JSON.parse(sealer.open(stored.rows[0]!.headers_cipher)!)).toEqual({ 'x-api-key': 'legacy-source-key' });
    const legacy = await owner.query<{ n: number }>(
      `SELECT (SELECT count(*)::int FROM integration_endpoints WHERE headers_cipher IS NULL AND headers <> '{}'::jsonb)
            + (SELECT count(*)::int FROM integration_sources WHERE headers_cipher IS NULL AND headers <> '{}'::jsonb) AS n`);
    expect(legacy.rows[0]?.n).toBe(0);
  });
});
