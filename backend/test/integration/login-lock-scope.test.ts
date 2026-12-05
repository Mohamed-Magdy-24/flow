import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';

// Each lock is tested through the real sign-in route with a small limit. The client address is set on the
// request itself (documentation addresses below), so the address counter sees a different client each time.
const EMP = 'employee@flow.test';
const EMP2 = 'employee2@flow.test';
const CFO = 'cfo@flow.test';
const GM = 'gm@flow.test';
const TREASURY = 'treasury@flow.test';
const WRONG = 'Wrong-Password-1';

const signIn = (h: Harness, email: string, password: string, address: string) =>
  h.app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email, password }, remoteAddress: address });

describe('sign-in lock on the email and address pair', () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness({ LOGIN_MAX_FAILURES: '3' });
  }, 180_000);
  afterAll(async () => {
    await h?.stop();
  });

  it('locks the pair after the pair limit, and does not lock the account for a different address', async () => {
    const A = '198.51.100.10';
    const B = '198.51.100.20';
    for (let i = 0; i < 3; i++) expect((await signIn(h, EMP, WRONG, A)).statusCode).toBe(401);
    // The pair (employee, address A) is locked: even the right password is refused from A.
    expect((await signIn(h, EMP, TEST_PASSWORD, A)).statusCode).toBe(401);
    // The same account from another address still signs in.
    expect((await signIn(h, EMP, TEST_PASSWORD, B)).statusCode).toBe(200);
    // Another account from the locked address is not affected by the pair.
    expect((await signIn(h, EMP2, TEST_PASSWORD, A)).statusCode).toBe(200);
  });
});

describe('sign-in email-only backstop', () => {
  let h: Harness;
  beforeAll(async () => {
    // Pair limit 2, backstop 5, address limit high so only the backstop can fire.
    h = await startHarness({ LOGIN_MAX_FAILURES: '2', LOGIN_ACCOUNT_MAX_FAILURES: '5', LOGIN_IP_MAX_FAILURES: '100' });
  }, 180_000);
  afterAll(async () => {
    await h?.stop();
  });

  it('locks the account from any address at its own, higher limit', async () => {
    // Four failures from four different addresses: each pair is at 1 of 2, the account at 4 of 5. Not locked yet.
    for (let i = 1; i <= 4; i++) expect((await signIn(h, EMP, WRONG, `198.51.101.${i}`)).statusCode).toBe(401);
    // A right password from a fresh address still signs in (this also clears the account counter).
    expect((await signIn(h, EMP, TEST_PASSWORD, '198.51.101.50')).statusCode).toBe(200);
    // Five more failures from five fresh addresses reach the account limit of 5.
    for (let i = 6; i <= 10; i++) expect((await signIn(h, EMP, WRONG, `198.51.101.${i}`)).statusCode).toBe(401);
    // The account is now locked for every address, including one that never failed.
    expect((await signIn(h, EMP, TEST_PASSWORD, '198.51.101.60')).statusCode).toBe(401);
    // Another account is not affected.
    expect((await signIn(h, EMP2, TEST_PASSWORD, '198.51.101.60')).statusCode).toBe(200);
  });
});

describe('sign-in address lock', () => {
  let h: Harness;
  beforeAll(async () => {
    // Pair limit and backstop high so only the address counter can fire.
    h = await startHarness({ LOGIN_MAX_FAILURES: '50', LOGIN_ACCOUNT_MAX_FAILURES: '100', LOGIN_IP_MAX_FAILURES: '4' });
  }, 180_000);
  afterAll(async () => {
    await h?.stop();
  });

  it('locks one address across all accounts at its limit, and leaves other addresses alone', async () => {
    const X = '198.51.102.10';
    const Y = '198.51.102.20';
    // Three failures across three accounts from one address: below the limit of 4.
    for (const email of [CFO, GM, TREASURY]) expect((await signIn(h, email, WRONG, X)).statusCode).toBe(401);
    expect((await signIn(h, EMP, TEST_PASSWORD, X)).statusCode).toBe(200);
    // The fourth failure from the same address reaches the limit.
    expect((await signIn(h, EMP2, WRONG, X)).statusCode).toBe(401);
    expect((await signIn(h, EMP, TEST_PASSWORD, X)).statusCode).toBe(401);
    // A different address still signs in.
    expect((await signIn(h, EMP, TEST_PASSWORD, Y)).statusCode).toBe(200);
  });
});
