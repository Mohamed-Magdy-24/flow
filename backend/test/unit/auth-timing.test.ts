import { describe, expect, it } from 'vitest';
import { AuthService } from '../../src/application/auth-service.js';

type Record = { id: string; passwordHash: string; status: string } | null;

function build(record: Record, locked: string[] = []) {
  const verified: string[] = [];
  const failures: string[] = [];
  const cleared: string[] = [];
  const hasher = {
    hash: async (plain: string) => `hashed:${plain}`,
    verify: async (hashed: string, plain: string) => {
      verified.push(hashed);
      return plain === 'Right-Password-1' && hashed === 'real-hash';
    },
  };
  const users = {
    lockedAttemptKeys: async (_db: unknown, keys: string[]) => new Set(keys.filter((k) => locked.includes(k))),
    findAuthByEmail: async () => record,
    registerFailure: async (_db: unknown, key: string) => {
      failures.push(key);
    },
    clearFailures: async (_db: unknown, key: string) => {
      cleared.push(key);
    },
    loadPrincipal: async () => null,
    singleSessionEnabled: async () => false,
  };
  // The digest is readable so the tests can name each counter.
  const codec = { generate: () => 'x', digest: (v: string) => v };
  const config = { loginMaxFailures: 5, loginAccountMaxFailures: 20, loginIpMaxFailures: 50, loginLockMinutes: 15, jwtAccessTtlSeconds: 900, refreshTtlDays: 7 };
  const tokens = { signAccess: async (id: string) => ({ token: `access:${id}`, jti: `jti-${id}`, expiresAt: new Date(Date.now() + 900_000) }) };
  const refreshTokens = { insert: async () => undefined };
  const totp = { find: async () => null };
  const svc = new AuthService({} as never, config as never, tokens as never, users as never, refreshTokens as never, {} as never, hasher, codec, totp as never, {} as never, { insertMany: async () => [] } as never);
  return { svc, verified, failures, cleared };
}

const PAIR = 'pair|known@x.test|1.2.3.4';
const ACCOUNT = 'account|known@x.test';
const ADDRESS = 'address|1.2.3.4';

describe('sign-in work does not depend on whether the email exists', () => {
  it('runs one password verification for an unknown email', async () => {
    const { svc, verified } = build(null);
    await expect(svc.login('nobody@x.test', 'Wrong-Password-1', '1.2.3.4')).rejects.toThrow();
    expect(verified).toHaveLength(1);
  });

  it('runs one password verification for a known account with a wrong password', async () => {
    const { svc, verified } = build({ id: 'u1', passwordHash: 'real-hash', status: 'active' });
    await expect(svc.login('known@x.test', 'Wrong-Password-1', '1.2.3.4')).rejects.toThrow();
    expect(verified).toEqual(['real-hash']);
  });

  it('runs a verification for a disabled account too', async () => {
    const { svc, verified } = build({ id: 'u1', passwordHash: 'real-hash', status: 'disabled' });
    await expect(svc.login('off@x.test', 'Wrong-Password-1', '1.2.3.4')).rejects.toThrow();
    expect(verified).toHaveLength(1);
  });

  it('still runs a verification when a counter is locked', async () => {
    const { svc, verified } = build({ id: 'u1', passwordHash: 'real-hash', status: 'active' }, [PAIR]);
    await expect(svc.login('known@x.test', 'Right-Password-1', '1.2.3.4')).rejects.toThrow('Invalid credentials');
    expect(verified).toEqual(['real-hash']);
  });

  it('uses the same dummy hash for every unknown email', async () => {
    const { svc, verified } = build(null);
    await svc.burnPasswordCheck('a');
    await svc.burnPasswordCheck('b');
    expect(new Set(verified).size).toBe(1);
  });
});

describe('sign-in counters', () => {
  it('counts a failure on all three scopes', async () => {
    const { svc, failures } = build({ id: 'u1', passwordHash: 'real-hash', status: 'active' });
    await expect(svc.login('known@x.test', 'Wrong-Password-1', '1.2.3.4')).rejects.toThrow();
    expect(failures.sort()).toEqual([ACCOUNT, ADDRESS, PAIR].sort());
  });

  it('does not count again on a counter that is already locked, so the lock is not extended', async () => {
    const { svc, failures } = build({ id: 'u1', passwordHash: 'real-hash', status: 'active' }, [PAIR]);
    await expect(svc.login('known@x.test', 'Wrong-Password-1', '1.2.3.4')).rejects.toThrow();
    expect(failures.sort()).toEqual([ACCOUNT, ADDRESS].sort());
  });

  it('a locked account gives the same answer for the right password, and issues no session', async () => {
    const { svc, failures } = build({ id: 'u1', passwordHash: 'real-hash', status: 'active' }, [ACCOUNT]);
    await expect(svc.login('known@x.test', 'Right-Password-1', '1.2.3.4')).rejects.toThrow('Invalid credentials');
    expect(failures.sort()).toEqual([ADDRESS, PAIR].sort());
  });

  it('a right password clears the pair and account counters, but not the address counter', async () => {
    const { svc, cleared } = build({ id: 'u1', passwordHash: 'real-hash', status: 'active' });
    const outcome = await svc.login('known@x.test', 'Right-Password-1', '1.2.3.4');
    expect(outcome.kind).toBe('session');
    if (outcome.kind === 'session') expect(outcome.pair.accessToken).toBe('access:u1');
    expect(cleared.sort()).toEqual([ACCOUNT, PAIR].sort());
  });
});
