import { describe, expect, it } from 'vitest';
import { AccountService } from '../../src/application/account-service.js';

// A second sign-up with the same email can pass the duplicate check at the same moment as the first.
// The unique index then rejects the insert (23505), and the answer must be the same as for an existing email.
function fakePool(insertError: { code: string } | null) {
  const calls: string[] = [];
  const query = async (sql: string) => {
    calls.push(sql.trim().split(/\s+/)[0] ?? '');
    // The role catalogue (migration 091): registration reads the standard role's row from the
    // pool before the transaction, with the flags migration 091 seeds for it.
    if (sql.includes('FROM roles r WHERE r.code')) {
      return {
        rows: [{
          id: 'r1', code: 'standard_user', name_en: 'Standard User', name_ar: 'مستخدم',
          is_system: true, active: true, all_sites: false, site_wide_view: false,
          top_approver: false, admin_grant_only: false, signup_offered: true,
          is_default: true, claim_scope: 'none', sort_order: 10, capabilities: [], holder_count: 0,
        }],
      };
    }
    if (sql.startsWith('SELECT id FROM users')) return { rows: [] };
    if (sql.startsWith('SELECT 1 FROM departments')) return { rows: [{ '?column?': 1 }] };
    if (sql.startsWith('INSERT INTO users')) {
      if (insertError) throw Object.assign(new Error('duplicate key'), insertError);
      return { rows: [{ id: 'u1', public_id: 'p1' }] };
    }
    return { rows: [] };
  };
  const client = { query, release: () => undefined };
  return { pool: { connect: async () => client, query } as never, calls };
}

const hasher = { hash: async (p: string) => `h:${p}`, verify: async () => false };
const roleClaims = { claim: async () => undefined, release: async () => undefined, availability: async () => ({ taken: new Set<string>(), takenSiteIds: new Set<string>(), takenDepartmentIds: new Set<string>() }), isClaimed: async () => true };
const setupCodes = { ensure: async () => null, matches: async () => false, consume: async () => undefined };
const audit = { append: async () => undefined };
const input = { fullName: 'Nour Newcomer', email: 'Nour.New@flow.test', password: 'Passw0rd!xyz-long', departmentId: '00000000-0000-4000-8000-000000000001', jobTitle: 'Clerk' };

describe('registration race on the same email', () => {
  it('answers like an existing account when the unique index rejects the insert', async () => {
    const { pool } = fakePool({ code: '23505' });
    const svc = new AccountService(pool, audit as never, 1, hasher, { insertMany: async () => {} } as never, roleClaims as never, setupCodes as never, {} as never, {} as never);
    await expect(svc.register(input)).resolves.toBeNull();
  });

  it('still reports other database errors', async () => {
    const { pool } = fakePool({ code: '08006' });
    const svc = new AccountService(pool, audit as never, 1, hasher, { insertMany: async () => {} } as never, roleClaims as never, setupCodes as never, {} as never, {} as never);
    await expect(svc.register(input)).rejects.toMatchObject({ code: '08006' });
  });

  it('creates the account when nothing conflicts', async () => {
    const { pool } = fakePool(null);
    const svc = new AccountService(pool, audit as never, 1, hasher, { insertMany: async () => {} } as never, roleClaims as never, setupCodes as never, {} as never, {} as never);
    await expect(svc.register(input)).resolves.toEqual({ id: 'u1', publicId: 'p1' });
  });

  it('refuses a weak password before any database work', async () => {
    const { pool, calls } = fakePool(null);
    const svc = new AccountService(pool, audit as never, 1, hasher, { insertMany: async () => {} } as never, roleClaims as never, setupCodes as never, {} as never, {} as never);
    await expect(svc.register({ ...input, password: 'password123' })).rejects.toMatchObject({ code: 'validation_failed' });
    expect(calls).toHaveLength(0);
  });
});
