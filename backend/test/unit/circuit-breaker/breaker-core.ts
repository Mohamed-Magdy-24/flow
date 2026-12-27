import { describe, expect, it } from 'vitest';
import { CircuitBreaker, CircuitBreakers, CircuitOpenError, isDependencyFailureStatus } from '../../../src/shared/circuit-breaker.js';

const fail = () => Promise.reject(new Error('connect ECONNREFUSED'));
const ok = () => Promise.resolve('answer');
describe('circuit breaker', () => {
  it('opens after the threshold of consecutive failures and then fails without calling', async () => {
    let at = 0;
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 3, cooldownMs: 30_000, now: () => at });
    let calls = 0;
    const counted = () => {
      calls += 1;
      return fail();
    };
    for (let i = 0; i < 3; i += 1) await expect(breaker.run(counted)).rejects.toThrow('ECONNREFUSED');
    expect(breaker.state).toBe('open');
    await expect(breaker.run(counted)).rejects.toBeInstanceOf(CircuitOpenError);
    await expect(breaker.run(counted)).rejects.toThrow('was not sent');
    expect(calls).toBe(3);
    at = 29_999;
    await expect(breaker.run(counted)).rejects.toBeInstanceOf(CircuitOpenError);
    expect(calls).toBe(3);
  });
  it('a success resets the consecutive count, so intermittent failures never open it', async () => {
    const breaker = new CircuitBreaker('NAV', { failureThreshold: 3, cooldownMs: 1_000, now: () => 0 });
    await expect(breaker.run(fail)).rejects.toThrow();
    await expect(breaker.run(fail)).rejects.toThrow();
    await expect(breaker.run(ok)).resolves.toBe('answer');
    await expect(breaker.run(fail)).rejects.toThrow();
    await expect(breaker.run(fail)).rejects.toThrow();
    expect(breaker.state).toBe('closed');
  });
  it('counts a returned failure result but still returns it to the caller', async () => {
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 2, cooldownMs: 1_000, now: () => 0 });
    const isFailure = (status: number) => isDependencyFailureStatus(status);
    await expect(breaker.run(() => Promise.resolve(503), isFailure)).resolves.toBe(503);
    // A 4xx refusal proves the dependency answered: it resets the count.
    await expect(breaker.run(() => Promise.resolve(403), isFailure)).resolves.toBe(403);
    await expect(breaker.run(() => Promise.resolve(503), isFailure)).resolves.toBe(503);
    expect(breaker.state).toBe('closed');
    await expect(breaker.run(() => Promise.resolve(429), isFailure)).resolves.toBe(429);
    expect(breaker.state).toBe('open');
  });
  it('after the cooldown one probe runs; its success closes, its failure reopens', async () => {
    let at = 0;
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 1, cooldownMs: 10_000, now: () => at });
    await expect(breaker.run(fail)).rejects.toThrow();
    at = 10_000;
    expect(breaker.state).toBe('half-open');
    await expect(breaker.run(fail)).rejects.toThrow('ECONNREFUSED');
    expect(breaker.state).toBe('open');
    at = 19_999;
    await expect(breaker.run(ok)).rejects.toBeInstanceOf(CircuitOpenError);
    at = 20_000;
    await expect(breaker.run(ok)).resolves.toBe('answer');
    expect(breaker.state).toBe('closed');
  });
  it('while the probe is in flight, concurrent calls still fail fast', async () => {
    let at = 0;
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 1, cooldownMs: 1_000, now: () => at });
    await expect(breaker.run(fail)).rejects.toThrow();
    at = 1_000;
    let release: (value: string) => void = () => undefined;
    const probe = breaker.run(() => new Promise<string>((resolve) => (release = resolve)));
    await expect(breaker.run(ok)).rejects.toBeInstanceOf(CircuitOpenError);
    release('recovered');
    await expect(probe).resolves.toBe('recovered');
    expect(breaker.state).toBe('closed');
  });

  it('rejects nonsensical tuning and bounds the per-key registry', () => {
    expect(() => new CircuitBreaker('x', { failureThreshold: 0 })).toThrow(RangeError);
    expect(() => new CircuitBreaker('x', { cooldownMs: 0 })).toThrow(RangeError);
    const registry = new CircuitBreakers({}, 2);
    const first = registry.for('https://a.example', 'A');
    expect(registry.for('https://a.example', 'A')).toBe(first);
    registry.for('https://b.example', 'B');
    registry.for('https://c.example', 'C');
    expect(registry.for('https://a.example', 'A')).not.toBe(first);
  });
});
