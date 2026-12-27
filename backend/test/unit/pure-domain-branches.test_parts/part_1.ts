import { describe, expect, it } from 'vitest';
import { CIRCUIT_BREAKER_DEFAULTS, CircuitBreaker, CircuitBreakers, CircuitOpenError, isDependencyFailureStatus } from '../../../src/shared/circuit-breaker.js';

describe('the circuit breaker, branch by branch', () => {
  it('ships the documented defaults and opens on the fifth consecutive failure', async () => {
    expect(CIRCUIT_BREAKER_DEFAULTS).toEqual({ failureThreshold: 5, cooldownMs: 30_000 });
    const breaker = new CircuitBreaker('ETA');
    expect(breaker.state).toBe('closed');
    for (let i = 0; i < 4; i += 1) await expect(breaker.run(() => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(breaker.state).toBe('closed');
    await expect(breaker.run(() => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(breaker.state).toBe('open');
    const failure = await breaker.run(() => Promise.resolve('never')).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(CircuitOpenError);
    expect(failure).toMatchObject({ dependency: 'ETA', name: 'CircuitOpenError' });
    expect((failure as CircuitOpenError).retryAfterMs).toBeGreaterThan(0);
    expect((failure as CircuitOpenError).retryAfterMs).toBeLessThanOrEqual(30_000);
  });

  it.each([
    [{ failureThreshold: 0 }, /failureThreshold/],
    [{ failureThreshold: -1 }, /failureThreshold/],
    [{ failureThreshold: 1.5 }, /failureThreshold/],
    [{ failureThreshold: Number.NaN }, /failureThreshold/],
    [{ cooldownMs: 0 }, /cooldownMs/],
    [{ cooldownMs: -5 }, /cooldownMs/],
    [{ cooldownMs: Number.NaN }, /cooldownMs/],
  ])('refuses the tuning %j', (options, message) => {
    expect(() => new CircuitBreaker('x', options)).toThrow(RangeError);
    expect(() => new CircuitBreaker('x', options)).toThrow(message);
  });

  it.each([
    [100, false],
    [200, false],
    [301, false],
    [400, false],
    [404, false],
    [428, false],
    [429, true],
    [500, true],
    [502, true],
    [503, true],
  ])('dependency-failure status %i is %s', (status, expected) => {
    expect(isDependencyFailureStatus(status)).toBe(expected);
  });

  it('a probe answered with a failure result reopens; a 4xx probe closes', async () => {
    let at = 0;
    const breaker = new CircuitBreaker('NAV', { failureThreshold: 1, cooldownMs: 1_000, now: () => at });
    const isFailure = (status: number) => isDependencyFailureStatus(status);
    await expect(breaker.run(() => Promise.resolve(503), isFailure)).resolves.toBe(503);
    expect(breaker.state).toBe('open');
    at = 1_000;
    await expect(breaker.run(() => Promise.resolve(500), isFailure)).resolves.toBe(500);
    expect(breaker.state).toBe('open');
    at = 2_000;
    await expect(breaker.run(() => Promise.resolve(403), isFailure)).resolves.toBe(403);
    expect(breaker.state).toBe('closed');
  });

  it('while a probe runs the state reads half-open and the refusal waits 0s', async () => {
    let at = 0;
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 1, cooldownMs: 1_000, now: () => at });
    await expect(breaker.run(() => Promise.reject(new Error('down')))).rejects.toThrow('down');
    at = 5_000;
    let release: (value: string) => void = () => undefined;
    const probe = breaker.run(() => new Promise<string>((resolve) => (release = resolve)));
    expect(breaker.state).toBe('half-open');
    await expect(breaker.run(() => Promise.resolve('never'))).rejects.toThrow('try again in 0s');
    release('back');
    await expect(probe).resolves.toBe('back');
    expect(breaker.state).toBe('closed');
  });

  it('returns the call result itself and never asks isFailure about a throw', async () => {
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 3, cooldownMs: 1_000, now: () => 0 });
    const value = { status: 200 };
    await expect(breaker.run(() => Promise.resolve(value))).resolves.toBe(value);
    let asked = false;
    await expect(
      breaker.run(
        () => Promise.reject(new Error('down')),
        () => {
          asked = true;
          return false;
        },
      ),
    ).rejects.toThrow('down');
    expect(asked).toBe(false);
  });

  it('the registry keeps the first breaker for a key and evicts the oldest past its cap', async () => {
    const registry = new CircuitBreakers({ failureThreshold: 1, cooldownMs: 60_000, now: () => 0 }, 1);
    const first = registry.for('https://a.example', 'A');
    expect(registry.for('https://a.example', 'A renamed')).toBe(first);
    await expect(first.run(() => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(first.state).toBe('open');
    registry.for('https://b.example', 'B');
    const recreated = registry.for('https://a.example', 'A');
    expect(recreated).not.toBe(first);
    expect(recreated.state).toBe('closed');
  });
});

export const BASE_ENV: Record<string, string> = {
  PORT: '4000',
  DATABASE_URL: 'postgres://flow@db.internal:5432/flow',
  JWT_ACCESS_SECRET: 'kX9$mQ2!vR7#zL4&pW8*sN3@hJ6%tY1^uE5',
  JWT_ACCESS_TTL_SECONDS: '900',
  REFRESH_TTL_DAYS: '30',
  CORS_ORIGINS: 'http://a.test, http://b.test',
  PAGE_SIZE_DEFAULT: '25',
  PAGE_SIZE_MAX: '100',
  ATTACHMENTS_DIR: '/tmp/flow-test-attachments',
  ATTACHMENT_MAX_BYTES: '10485760',
  CHAT_EDIT_MINUTES: '5',
};
