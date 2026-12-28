import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../src/infrastructure/db/migrate.js';
import { runAsSystem, runWithTenant } from '../../src/shared/tenant-context.js';
import { PushRepository } from '../../src/infrastructure/repositories/push-repository.js';
import { TotpRepository } from '../../src/infrastructure/repositories/totp-repository.js';
import { UserRepository } from '../../src/infrastructure/repositories/user-repository.js';

/**
 * Secret columns (migrations 119-121) against a real PostgreSQL as flow_app:
 * credential columns are write-only for the runtime role (no SELECT, no
 * SELECT *, no WHERE on them), the SECURITY DEFINER accessors return them
 * only under the context each caller legitimately runs in, and the RLS
 * classify trigger cannot re-grant them on a later ALTER TABLE.
 */
const MIGRATIONS = path.resolve('migrations');
const SITE_A = '11111111-1111-1111-1111-111111111111';
const SITE_B = '22222222-2222-2222-2222-222222222222';
const USER_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
let pg: EmbeddedPostgres;
let owner: ReturnType<typeof createPool>;
let app: ReturnType<typeof createPool>;
let integrationId: string;
let endpointId: string;
let sourceId: string;
let portalId: string;

const RESTRICTED: [string, string][] = [
  ['users', 'password_hash'],
  ['refresh_tokens', 'token_hash'],
  ['setup_code', 'code_hash'],
  ['user_totp', 'secret_sealed'],
  ['user_totp', 'pending_secret_sealed'],
  ['totp_recovery_codes', 'code_hash'],
  ['totp_login_challenges', 'token_hash'],
  ['automation_webhook_tokens', 'token_hash'],
  ['push_subscriptions', 'sealed'],
  ['push_deliveries', 'lease_token'],
  ['eta_issuer_profiles', 'client_secret_sealed'],
  ['integration_tokens', 'token_hash'],
  ['integration_endpoints', 'secret_cipher'],
  ['integration_sources', 'secret_cipher'],
  ['portal_connections', 'secret_cipher'],
];

beforeAll(async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'flow-pg-secret-'));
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
  await owner.query('INSERT INTO sites (id, code, name_en, name_ar) VALUES ($1, $2, $3, $3), ($4, $5, $3, $3)',
    [SITE_A, 'BNF', 'Factory', SITE_B, 'RNF']);
  await owner.query(
    `INSERT INTO users (id, email, full_name, password_hash) VALUES
       ($1, 'a@flow.test', 'A', 'hash-a'), ($2, 'b@flow.test', 'B', 'hash-b')`, [USER_A, USER_B]);
  await owner.query(
    `INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at)
     VALUES ($1, gen_random_uuid(), 'refresh-hash', now() + interval '1 day')`, [USER_A]);
  await owner.query(`INSERT INTO setup_code (id, code_hash) VALUES (true, 'setup-hash')`);
  await owner.query(
    `INSERT INTO user_totp (user_id, pending_secret_sealed, pending_expires_at)
     VALUES ($1, 'pending-sealed', now() + interval '5 minutes')`, [USER_A]);
  await owner.query('INSERT INTO totp_recovery_codes (user_id, code_hash) VALUES ($1, $2)', [USER_A, 'recovery-hash']);
  await owner.query(
    `INSERT INTO totp_login_challenges (token_hash, user_id, expires_at)
     VALUES ('challenge-hash', $1, now() + interval '5 minutes')`, [USER_A]);
  await owner.query(
    `INSERT INTO eta_issuer_profiles (site_id, taxpayer_rin, taxpayer_name, taxpayer_activity_code,
       branch_id, governate, region_city, street, building_number, client_id, client_secret_sealed, updated_by)
     VALUES ($1, '123456789', 'Co', '1234', '0', 'Cairo', 'Cairo', 'St', '1', 'cid', 'eta-sealed', $2)`, [SITE_A, USER_A]);
  const integration = await owner.query<{ id: string }>(
    `INSERT INTO integrations (code, name_en, name_ar, owner_user_id)
     VALUES ('erp', 'ERP', 'ERP', $1) RETURNING id`, [USER_A]);
  integrationId = integration.rows[0]!.id;
  const endpoint = await owner.query<{ id: string }>(
    `INSERT INTO integration_endpoints (integration_id, direction, url, secret_cipher, owner_user_id)
     VALUES ($1, 'outbound', 'https://erp.example.com/hook', 'endpoint-sealed', $2) RETURNING id`,
    [integrationId, USER_A]);
  endpointId = endpoint.rows[0]!.id;
  const source = await owner.query<{ id: string }>(
    `INSERT INTO integration_sources (integration_id, name, service_url, entity_set, secret_cipher, owner_user_id)
     VALUES ($1, 'NAV', 'https://nav.example.com/OData', 'Invoices', 'source-sealed', $2) RETURNING id`,
    [integrationId, USER_A]);
  sourceId = source.rows[0]!.id;
  await owner.query(
    `INSERT INTO integration_tokens (integration_id, label, token_hash, owner_user_id)
     VALUES ($1, 'inbound', 'integration-token-hash', $2)`, [integrationId, USER_A]);
  await owner.query(
    `INSERT INTO integration_shares (integration_id, subject_kind, subject_user_id, shared_by_user_id)
     VALUES ($1, 'user', $2, $3)`, [integrationId, USER_B, USER_A]);
  const portal = await owner.query<{ id: string }>(
    `INSERT INTO portal_connections (owner_user_id, environment, username, secret_cipher)
     VALUES ($1, 'production', 'portal-user', 'portal-sealed') RETURNING id`, [USER_A]);
  portalId = portal.rows[0]!.id;
}, 180_000);

afterAll(async () => {
  await app?.end();
  await owner?.end();
  await pg?.stop();
});

describe('column privileges', () => {
  it('flow_app has no SELECT on any restricted credential column, but keeps writes', async () => {
    for (const [table, column] of RESTRICTED) {
      const r = await owner.query<{ sel: boolean; ins: boolean; upd: boolean }>(
        `SELECT has_column_privilege('flow_app', $1, $2, 'SELECT') AS sel,
                has_column_privilege('flow_app', $1, $2, 'INSERT') AS ins,
                has_column_privilege('flow_app', $1, $2, 'UPDATE') AS upd`,
        [`public.${table}`, column]);
      expect(r.rows[0], `${table}.${column}`).toEqual({ sel: false, ins: true, upd: true });
    }
  });

  it('direct reads, SELECT * and WHERE on a secret are refused; plain columns still read', async () => {
    await runAsSystem(async () => {
      await expect(app.query('SELECT password_hash FROM users')).rejects.toThrow(/permission denied/);
      await expect(app.query('SELECT * FROM users')).rejects.toThrow(/permission denied/);
      await expect(app.query("SELECT id FROM refresh_tokens WHERE token_hash = 'refresh-hash'"))
        .rejects.toThrow(/permission denied/);
      await expect(app.query('SELECT sealed FROM push_subscriptions')).rejects.toThrow(/permission denied/);
      const ok = await app.query<{ email: string }>('SELECT email FROM users WHERE id = $1', [USER_A]);
      expect(ok.rows[0]?.email).toBe('a@flow.test');
    });
  });

  it('secret columns stay write-only: insert and update work, the value cannot be read back', async () => {
    await runAsSystem(async () => {
      await app.query(
        `INSERT INTO users (email, full_name, password_hash) VALUES ('c@flow.test', 'C', 'hash-c')`);
      await app.query('UPDATE users SET password_hash = $2 WHERE id = $1', [USER_B, 'hash-b2']);
      await expect(app.query("SELECT id FROM users WHERE password_hash = 'hash-c'"))
        .rejects.toThrow(/permission denied/);
    });
    const check = await owner.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE email = $1', ['c@flow.test']);
    expect(check.rows[0]?.password_hash).toBe('hash-c');
  });
});

describe('definer accessors enforce the pinned context', () => {
  it('auth lookup and refresh lookup need the system context', async () => {
    const users = new UserRepository();
    const asSystem = await runAsSystem(() => users.findAuthByEmail(app, 'A@flow.test'));
    expect(asSystem).toMatchObject({ id: USER_A, passwordHash: 'hash-a', status: 'active' });
    const asUser = await runWithTenant({ userId: USER_A, siteIds: [SITE_A] },
      () => users.findAuthByEmail(app, 'a@flow.test'));
    expect(asUser).toBeNull();
    const refresh = await runAsSystem(() =>
      app.query('SELECT user_id FROM flow_refresh_by_hash($1)', ['refresh-hash']));
    expect(refresh.rows).toHaveLength(1);
    const refreshAsUser = await runWithTenant({ userId: USER_A, siteIds: [SITE_A] },
      () => app.query('SELECT user_id FROM flow_refresh_by_hash($1)', ['refresh-hash']));
    expect(refreshAsUser.rows).toEqual([]);
    const setup = await runAsSystem(() =>
      app.query<{ ok: boolean }>("SELECT flow_setup_code_matches('setup-hash') AS ok"));
    expect(setup.rows[0]?.ok).toBe(true);
    const setupAsUser = await runWithTenant({ userId: USER_A, siteIds: [SITE_A] },
      () => app.query<{ ok: boolean }>("SELECT flow_setup_code_matches('setup-hash') AS ok"));
    expect(setupAsUser.rows[0]?.ok).toBe(false);
  });

  it('a password hash is returned to its own account or system, never to another account', async () => {
    const users = new UserRepository();
    expect(await runWithTenant({ userId: USER_A, siteIds: [SITE_A] },
      () => users.passwordHashFor(app, USER_A))).toBe('hash-a');
    expect(await runWithTenant({ userId: USER_B, siteIds: [SITE_A] },
      () => users.passwordHashFor(app, USER_A))).toBeNull();
    expect(await users.passwordHashFor(app, USER_A)).toBeNull(); // no context fails closed
  });

  it('totp record, confirm, recovery spend and challenge are context-checked', async () => {
    const totp = new TotpRepository();
    const mine = await runWithTenant({ userId: USER_A, siteIds: [SITE_A] }, () => totp.find(app, USER_A));
    expect(mine?.pendingSecretSealed).toBe('pending-sealed');
    const theirs = await runWithTenant({ userId: USER_B, siteIds: [SITE_A] }, () => totp.find(app, USER_A));
    expect(theirs).toBeNull();
    await expect(runWithTenant({ userId: USER_B, siteIds: [SITE_A] }, () => totp.confirm(app, USER_A, 7)))
      .rejects.toThrow(/refused/);
    await runWithTenant({ userId: USER_A, siteIds: [SITE_A] }, () => totp.confirm(app, USER_A, 7));
    const after = await runAsSystem(() => totp.find(app, USER_A));
    expect(after).toMatchObject({ secretSealed: 'pending-sealed', pendingSecretSealed: null, lastCounter: 7 });
    expect(await runWithTenant({ userId: USER_B, siteIds: [SITE_A] },
      () => totp.spendRecoveryCode(app, USER_A, 'recovery-hash'))).toBe(false);
    expect(await runWithTenant({ userId: USER_A, siteIds: [SITE_A] },
      () => totp.spendRecoveryCode(app, USER_A, 'recovery-hash'))).toBe(true);
    const challenge = await runAsSystem(() => totp.findChallenge(app, 'challenge-hash'));
    expect(challenge?.userId).toBe(USER_A);
    expect(await runWithTenant({ userId: USER_A, siteIds: [SITE_A] },
      () => totp.findChallenge(app, 'challenge-hash'))).toBeNull();
    expect(await runAsSystem(() => totp.registerChallengeFailure(app, 'challenge-hash'))).toBe(1);
    await runAsSystem(() => totp.deleteChallenge(app, 'challenge-hash'));
    expect(await runAsSystem(() => totp.findChallenge(app, 'challenge-hash'))).toBeNull();
  });

  it('the ETA secret follows the pinned site scope', async () => {
    const inScope = await runWithTenant({ userId: USER_A, siteIds: [SITE_A] },
      () => app.query<{ s: string | null }>('SELECT flow_eta_client_secret($1) AS s', [SITE_A]));
    expect(inScope.rows[0]?.s).toBe('eta-sealed');
    const outScope = await runWithTenant({ userId: USER_A, siteIds: [SITE_B] },
      () => app.query<{ s: string | null }>('SELECT flow_eta_client_secret($1) AS s', [SITE_A]));
    expect(outScope.rows[0]?.s).toBeNull();
    const noContext = await app.query<{ s: string | null }>('SELECT flow_eta_client_secret($1) AS s', [SITE_A]);
    expect(noContext.rows[0]?.s).toBeNull();
  });

  it('push registration is write-only and claiming needs system', async () => {
    const push = new PushRepository();
    const fingerprint = 'a'.repeat(64);
    const subId = await runWithTenant({ userId: USER_A, siteIds: [SITE_A] }, () =>
      push.upsert(app, { userId: USER_A, channel: 'fcm', fingerprint, sealed: 'sealed-1', platform: null }));
    // Re-registering the same device updates the sealed value (EXCLUDED path).
    await runWithTenant({ userId: USER_A, siteIds: [SITE_A] }, () =>
      push.upsert(app, { userId: USER_A, channel: 'fcm', fingerprint, sealed: 'sealed-2', platform: null }));
    const note = await owner.query<{ id: string }>(
      `INSERT INTO notifications (user_id, event) VALUES ($1, 'paper_moved') RETURNING id`, [USER_A]);
    await owner.query(
      `INSERT INTO push_deliveries (notification_id, subscription_id, channel) VALUES ($1, $2, 'fcm')`,
      [note.rows[0]?.id, subId]);
    expect(await runAsSystem(() => push.countForUser(app, USER_A))).toBe(1);
    const asUser = await runWithTenant({ userId: USER_A, siteIds: [SITE_A] },
      () => push.claimDue(app, ['fcm'], 10, 60));
    expect(asUser).toEqual([]);
    const claimed = await runAsSystem(() => push.claimDue(app, ['fcm'], 10, 60));
    expect(claimed).toHaveLength(1);
    expect(claimed[0]).toMatchObject({ sealed: 'sealed-2', channel: 'fcm', event: 'paper_moved' });
    await runAsSystem(() => push.markSent(app, claimed[0]!.deliveryId, claimed[0]!.leaseToken));
    const done = await owner.query<{ status: string }>(
      'SELECT status FROM push_deliveries WHERE id = $1', [claimed[0]?.deliveryId]);
    expect(done.rows[0]?.status).toBe('sent');
  });

  it('the integration token hash lookup needs system and never returns the hash', async () => {
    const asSystem = await runAsSystem(() =>
      app.query('SELECT token_id, integration_id, owner_user_id FROM flow_integration_token_by_hash($1)',
        ['integration-token-hash']));
    expect(asSystem.rows).toEqual([{ token_id: expect.any(String), integration_id: integrationId, owner_user_id: USER_A }]);
    const asOwner = await runWithTenant({ userId: USER_A, siteIds: [SITE_A] }, () =>
      app.query('SELECT token_id FROM flow_integration_token_by_hash($1)', ['integration-token-hash']));
    expect(asOwner.rows).toEqual([]);
    await runAsSystem(async () => {
      await expect(app.query('SELECT token_hash FROM integration_tokens')).rejects.toThrow(/permission denied/);
      await expect(app.query('SELECT secret_cipher FROM integration_endpoints')).rejects.toThrow(/permission denied/);
      await expect(app.query('SELECT secret_cipher FROM integration_sources')).rejects.toThrow(/permission denied/);
      await expect(app.query('SELECT secret_cipher FROM portal_connections')).rejects.toThrow(/permission denied/);
      await expect(app.query('SELECT * FROM integration_sources')).rejects.toThrow(/permission denied/);
    });
  });

  it('endpoint and portal ciphers answer only to system or their owner', async () => {
    const cipher = async (sql: string, id: string) =>
      (await app.query<{ c: string | null }>(sql, [id])).rows[0]?.c ?? null;
    const endpointSql = 'SELECT flow_endpoint_secret_cipher($1) AS c';
    const portalSql = 'SELECT flow_portal_secret_cipher($1) AS c';
    expect(await runAsSystem(() => cipher(endpointSql, endpointId))).toBe('endpoint-sealed');
    expect(await runWithTenant({ userId: USER_A, siteIds: [SITE_A] }, () => cipher(endpointSql, endpointId)))
      .toBe('endpoint-sealed');
    // A share on the connection does not carry the endpoint secret.
    expect(await runWithTenant({ userId: USER_B, siteIds: [SITE_A] }, () => cipher(endpointSql, endpointId)))
      .toBeNull();
    expect(await cipher(endpointSql, endpointId)).toBeNull();
    expect(await runWithTenant({ userId: USER_A, siteIds: [SITE_A] }, () => cipher(portalSql, portalId)))
      .toBe('portal-sealed');
    expect(await runWithTenant({ userId: USER_B, siteIds: [SITE_A] }, () => cipher(portalSql, portalId)))
      .toBeNull();
    const has = async (userId: string) => (await runWithTenant({ userId, siteIds: [SITE_A] }, () =>
      app.query<{ h: boolean }>('SELECT flow_endpoint_has_secret($1) AS h', [endpointId]))).rows[0]?.h;
    expect(await has(USER_A)).toBe(true);
    expect(await has(USER_B)).toBe(false);
  });

  it('a source cipher answers to system, the owner, or a live share -- nobody else', async () => {
    const cipher = async () =>
      (await app.query<{ c: string | null }>('SELECT flow_source_secret_cipher($1) AS c', [sourceId]))
        .rows[0]?.c ?? null;
    expect(await runAsSystem(cipher)).toBe('source-sealed');
    expect(await runWithTenant({ userId: USER_A, siteIds: [SITE_A] }, cipher)).toBe('source-sealed');
    // USER_B holds a live user share on this company connection: browsing
    // through the source is exactly the reach the share grants.
    expect(await runWithTenant({ userId: USER_B, siteIds: [SITE_A] }, cipher)).toBe('source-sealed');
    expect(await cipher()).toBeNull();
    await owner.query('UPDATE integration_shares SET revoked_at = now() WHERE integration_id = $1', [integrationId]);
    expect(await runWithTenant({ userId: USER_B, siteIds: [SITE_A] }, cipher)).toBeNull();
    const has = await runWithTenant({ userId: USER_A, siteIds: [SITE_A] }, () =>
      app.query<{ h: boolean }>('SELECT flow_source_has_secret($1) AS h', [sourceId]));
    expect(has.rows[0]?.h).toBe(true);
  });
});

describe('the classify trigger cannot undo the restriction', () => {
  it('a later ALTER TABLE keeps secret columns restricted and grants the new column', async () => {
    await owner.query('ALTER TABLE users ADD COLUMN secret_probe_note text');
    const r = await owner.query<{ sel_secret: boolean; sel_new: boolean }>(
      `SELECT has_column_privilege('flow_app', 'public.users', 'password_hash', 'SELECT') AS sel_secret,
              has_column_privilege('flow_app', 'public.users', 'secret_probe_note', 'SELECT') AS sel_new`);
    expect(r.rows[0]).toEqual({ sel_secret: false, sel_new: true });
    await owner.query('ALTER TABLE users DROP COLUMN secret_probe_note');
  });

  it('a newly created table with a credential-shaped column is restricted at creation', async () => {
    await owner.query('CREATE TABLE public.secret_probe (id int PRIMARY KEY, api_token_hash text, note text)');
    try {
      const r = await owner.query<{ sel_secret: boolean; sel_note: boolean }>(
        `SELECT has_column_privilege('flow_app', 'public.secret_probe', 'api_token_hash', 'SELECT') AS sel_secret,
                has_column_privilege('flow_app', 'public.secret_probe', 'note', 'SELECT') AS sel_note`);
      expect(r.rows[0]).toEqual({ sel_secret: false, sel_note: true });
    } finally {
      await owner.query('DROP TABLE public.secret_probe');
    }
  });
});
