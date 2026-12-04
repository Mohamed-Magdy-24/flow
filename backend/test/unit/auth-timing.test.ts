import { describe, expect, it } from 'vitest';
import { AuthService } from '../../src/application/auth-service.js';

function build(record: { passwordHash: string; status: string } | null) {
  const verified: string[] = [];
  const hasher = {
    hash: async (plain: string) => `hashed:${plain}`,
    verify: async (hashed: string, _plain: string) => {
      verified.push(hashed);
      return false;
    },
  };
  const users = {
    isLocked: async () => false,
    findAuthByEmail: async () => record,
    registerFailure: async () => undefined,
    clearFailures: async () => undefined,
  };
  const codec = { generate: () => 'x', digest: (v: string) => `d:${v}` };
  const config = { loginMaxFailures: 5, loginLockMinutes: 15 };
  const svc = new AuthService({} as never, config as never, {} as never, users as never, {} as never, {} as never, hasher, codec);
  return { svc, verified };
}

describe('sign-in work does not depend on whether the email exists', () => {
  it('runs one password verification for an unknown email', async () => {
    const { svc, verified } = build(null);
    await expect(svc.login('nobody@x.test', 'Wrong-Password-1', '1.2.3.4')).rejects.toThrow();
    expect(verified).toHaveLength(1);
  });

  it('runs one password verification for a known account with a wrong password', async () => {
    const { svc, verified } = build({ passwordHash: 'real-hash', status: 'active' });
    await expect(svc.login('known@x.test', 'Wrong-Password-1', '1.2.3.4')).rejects.toThrow();
    expect(verified).toEqual(['real-hash']);
  });

  it('runs a verification for a disabled account too', async () => {
    const { svc, verified } = build({ passwordHash: 'real-hash', status: 'disabled' });
    await expect(svc.login('off@x.test', 'Wrong-Password-1', '1.2.3.4')).rejects.toThrow();
    expect(verified).toHaveLength(1);
  });

  it('uses the same dummy hash for every unknown email', async () => {
    const { svc, verified } = build(null);
    await svc.burnPasswordCheck('a');
    await svc.burnPasswordCheck('b');
    expect(new Set(verified).size).toBe(1);
  });
});
