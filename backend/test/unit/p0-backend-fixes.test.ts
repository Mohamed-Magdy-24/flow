import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AccountService } from '../../src/application/account-service.js';
import { withTransaction } from '../../src/infrastructure/db/pool.js';
import { currentTenant, runAsSystem, runWithTenant } from '../../src/shared/tenant-context.js';
import { assertRuntimeDbRole, runtimeRoleProblem } from '../../src/infrastructure/db/runtime-role-check.js';

// P0 wave: vacant CFO/GM self-registration, owner runtime in the scale
// compose, no-context transactions defaulting to system, and the four
// post-102 tables without RLS. Each test pins one of those shut.

function cataloguePool(role: { code: string; adminGrantOnly: boolean; signupOffered: boolean }) {
  const calls: string[] = [];
  const query = async (sql: string) => {
    calls.push(sql);
    if (sql.includes('FROM roles r WHERE r.code')) {
      return {
        rows: [{
          id: 'r1', code: role.code, name_en: role.code, name_ar: role.code,
          is_system: true, active: true, all_sites: true, site_wide_view: true,
          top_approver: true, admin_grant_only: role.adminGrantOnly,
          signup_offered: role.signupOffered, is_default: false,
          claim_scope: 'global', sort_order: 110, capabilities: [], holder_count: 0,
        }],
      };
    }
    return { rows: [] };
  };
  const client = { query, release: () => undefined };
  return { pool: { connect: async () => client, query } as never, calls };
}

const hasher = { hash: async (p: string) => `h:${p}`, verify: async () => false };
const roleClaims = { claim: async () => undefined, release: async () => undefined, availability: async () => ({ takenGlobal: [], takenSiteIds: [], takenDepartmentIds: [] }), isClaimed: async () => true };
const setupCodes = { ensure: async () => null, matches: async () => false, consume: async () => undefined };
const audit = { append: async () => undefined };
const base = { fullName: 'Nour Newcomer', email: 'nour.new@flow.test', password: 'Passw0rd!xyz-long', jobTitle: 'Clerk' };

function service(pool: never) {
  return new AccountService(pool, audit as never, 1, hasher, { insertMany: async () => {} } as never, roleClaims as never, setupCodes as never, {} as never, {} as never);
}

describe('sign-up creates the administrator and nothing else', () => {
  // Sign-up used to create an ordinary account that then needed every grant before it could work.
  // It now creates only the first administrator, with the one-time setup code, and refuses
  // everything else: no role can be named at sign-up at all.
  const codePool = (claimed: boolean, codeMatches: boolean) => {
    const calls: string[] = [];
    const query = async (sql: string) => {
      calls.push(sql);
      if (sql.startsWith('SELECT id FROM users')) return { rows: [] };
      if (sql.startsWith('INSERT INTO users')) return { rows: [{ id: 'u1', public_id: 'FL-1' }] };
      return { rows: [] };
    };
    const client = { query, release: () => undefined };
    const claims = { ...roleClaims, isClaimed: async () => claimed };
    const codes = { ...setupCodes, matches: async () => codeMatches };
    return { pool: { connect: async () => client, query } as never, calls, claims, codes };
  };
  const serviceWith = (pool: never, claims: never, codes: never) =>
    new AccountService(pool, audit as never, 1, hasher, { insertMany: async () => {} } as never, claims, codes, {} as never, {} as never);
  const signup = { fullName: 'Nour Newcomer', email: 'nour.new@flow.test', password: 'Passw0rd!xyz-long', activationCode: 'ABCDEFGHJK' };

  it('refuses once the administrator exists, and says so on the code', async () => {
    const { pool, claims, codes, calls } = codePool(true, true);
    await expect(serviceWith(pool, claims as never, codes as never).register(signup))
      .rejects.toMatchObject({ code: 'forbidden', fields: { activationCode: 'administrator_taken' } });
    expect(calls.some((sql) => sql.includes('INSERT INTO users'))).toBe(false);
  });

  it('refuses a missing or wrong setup code', async () => {
    const { pool, claims, codes } = codePool(false, false);
    await expect(serviceWith(pool, claims as never, codes as never).register(signup))
      .rejects.toMatchObject({ code: 'forbidden', fields: { activationCode: 'setup_code_wrong' } });
  });

  it('creates the administrator with the right code', async () => {
    const { pool, claims, codes } = codePool(false, true);
    await expect(serviceWith(pool, claims as never, codes as never).register(signup)).resolves.toEqual({ id: 'u1', publicId: 'FL-1' });
  });
});

describe('migration 112', () => {
  const sql = readFileSync(new URL('../../migrations/112_p0_signup_and_rls.sql', import.meta.url), 'utf8');

  it('stops offering admin-grant-only roles at sign-up, Administrator excepted', () => {
    expect(sql).toContain('SET signup_offered = false');
    expect(sql).toContain("WHERE admin_grant_only AND code <> 'administrator'");
  });

  it('enables and forces RLS with policies on the four post-102 tables', () => {
    for (const table of ['vacant_role_escalations', 'outbound_destinations', 'sod_rules', 'cycle_versions']) {
      expect(sql).toContain(table);
    }
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('FORCE ROW LEVEL SECURITY');
    expect(sql).toContain('flow_app_all');
    expect(sql).toContain('flow_site_scope_restrictive');
    expect(sql).toContain('flow_context_required');
  });
});

describe('scale compose runtime role', () => {
  const compose = readFileSync(new URL('../../../docker-compose.scale.yml', import.meta.url), 'utf8');

  it('runs PgBouncer and the api as flow_app, migrate stays owner', () => {
    expect(compose).toContain('DB_USER: flow_app');
    expect(compose).toContain('postgres://flow_app@pgbouncer:6432/flow');
    expect(compose).toContain('postgres://flow_app@db:5432/flow');
    expect(compose).not.toContain('postgres://flow@pgbouncer');
    // The migrate service keeps the owner connection for DDL.
    expect(compose).toContain('postgres://flow@db:5432/flow');
  });
});

describe('runtime role startup check', () => {
  it('accepts a least-privilege runtime role', () => {
    expect(runtimeRoleProblem({ role: 'flow_app', isSuperuser: false, bypassesRls: false, ownedTables: 0 })).toBeNull();
  });

  it.each([
    [{ role: 'flow', isSuperuser: true, bypassesRls: false, ownedTables: 0 }, 'superuser'],
    [{ role: 'flow', isSuperuser: false, bypassesRls: true, ownedTables: 0 }, 'BYPASSRLS'],
    [{ role: 'flow', isSuperuser: false, bypassesRls: false, ownedTables: 42 }, 'owns 42'],
  ])('refuses %o', (facts, fragment) => {
    expect(runtimeRoleProblem(facts)).toContain(fragment);
  });

  it('throws in production and only warns outside it', async () => {
    const pool = { query: async () => ({ rows: [{ role: 'flow', is_superuser: false, bypasses_rls: false, owned_tables: 3 }] }) } as never;
    await expect(assertRuntimeDbRole(pool, 'DATABASE_URL', 'production')).rejects.toThrow('Refusing to start');
    const warnings: string[] = [];
    await assertRuntimeDbRole(pool, 'DATABASE_URL', 'development', (m) => warnings.push(m));
    expect(warnings).toHaveLength(1);
  });
});

describe('transaction tenant context is fail-closed', () => {
  function recordingPool() {
    const gucs: unknown[][] = [];
    const client = {
      query: async (sql: string, params?: unknown[]) => {
        if (sql.includes('set_config')) gucs.push(params ?? []);
        return { rows: [] };
      },
      release: () => undefined,
    };
    return { pool: { connect: async () => client } as never, gucs };
  }

  it('pins empty GUCs when there is no context, never system', async () => {
    const { pool, gucs } = recordingPool();
    await withTransaction(pool, async () => undefined);
    expect(gucs).toEqual([['', '', '']]);
  });

  it('pins the system GUCs only inside an explicit runAsSystem', async () => {
    const { pool, gucs } = recordingPool();
    await runAsSystem(() => withTransaction(pool, async () => undefined));
    expect(gucs).toEqual([['system', '*', 'system']]);
    expect(currentTenant()).toBeUndefined();
  });

  it('pins the principal context inside runWithTenant', async () => {
    const { pool, gucs } = recordingPool();
    await runWithTenant({ userId: 'u1', siteIds: ['s1'], roles: ['accountant'] }, () => withTransaction(pool, async () => undefined));
    expect(gucs).toEqual([['u1', 's1', 'accountant']]);
  });
});
