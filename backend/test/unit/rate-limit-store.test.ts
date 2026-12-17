import { describe, expect, it } from 'vitest';
import {
  FallbackRateLimitCounter,
  FastifyRateLimitStore,
  MemoryRateLimitCounter,
  RedisRateLimitCounter,
  type RateLimitCounter,
  type RedisEvalClient,
} from '../../src/infrastructure/rate-limit/rate-limit-store.js';
import { CounterRateLimiter } from '../../src/infrastructure/jobs/fixed-window-limiter.js';

/**
 * A Redis stand-in with the one behaviour the counter relies on: INCR with an expiry set on the
 * first increment of a window. It records the keys it was asked about, prefix included.
 */
class FakeRedis implements RedisEvalClient {
  readonly keys: string[] = [];
  private readonly counts = new Map<string, { count: number; expiresAt: number }>();
  now = 0;

  async eval(script: string, _numberOfKeys: number, key: string | number, windowMs: string | number): Promise<unknown> {
    if (script.includes('PING')) return 'PONG';
    const name = String(key);
    this.keys.push(name);
    const current = this.counts.get(name);
    if (!current || this.now >= current.expiresAt) {
      this.counts.set(name, { count: 1, expiresAt: this.now + Number(windowMs) });
      return [1, Number(windowMs)];
    }
    current.count += 1;
    return [current.count, current.expiresAt - this.now];
  }

  async quit(): Promise<unknown> {
    return 'OK';
  }
}

describe('the memory counter', () => {
  it('counts inside a fixed window and resets whole when it ends', async () => {
    let now = 0;
    const counter = new MemoryRateLimitCounter(() => now);
    expect(await counter.incr('a', 60_000)).toEqual({ current: 1, ttlMs: 60_000 });
    now = 10_000;
    expect(await counter.incr('a', 60_000)).toEqual({ current: 2, ttlMs: 50_000 });
    expect(await counter.incr('b', 60_000)).toEqual({ current: 1, ttlMs: 60_000 });
    now = 60_000;
    expect(await counter.incr('a', 60_000)).toEqual({ current: 1, ttlMs: 60_000 });
  });
});

describe('the Redis counter', () => {
  it('counts under the configured prefix, so replicas share one limit', async () => {
    const redis = new FakeRedis();
    const oneReplica = new RedisRateLimitCounter(redis, 'flow:rl:');
    const anotherReplica = new RedisRateLimitCounter(redis, 'flow:rl:');
    expect((await oneReplica.incr('1.2.3.4', 60_000)).current).toBe(1);
    expect((await anotherReplica.incr('1.2.3.4', 60_000)).current).toBe(2);
    expect(redis.keys).toEqual(['flow:rl:1.2.3.4', 'flow:rl:1.2.3.4']);
    redis.now = 61_000;
    expect((await oneReplica.incr('1.2.3.4', 60_000)).current).toBe(1);
  });
});

describe('the fallback counter', () => {
  it('counts in memory while Redis is not answering, and warns once', async () => {
    const warnings: string[] = [];
    const down: RateLimitCounter = {
      incr: async () => {
        throw new Error('connect ECONNREFUSED');
      },
      ping: async () => false,
      close: async () => undefined,
    };
    const counter = new FallbackRateLimitCounter(down, new MemoryRateLimitCounter(), (err) => warnings.push(err.message));
    expect((await counter.incr('a', 60_000)).current).toBe(1);
    expect((await counter.incr('a', 60_000)).current).toBe(2);
    expect(warnings).toEqual(['connect ECONNREFUSED']);
  });

  it('returns to the primary when it answers again', async () => {
    let down = true;
    const primary: RateLimitCounter = {
      incr: async () => {
        if (down) throw new Error('down');
        return { current: 41, ttlMs: 1_000 };
      },
      ping: async () => false,
      close: async () => undefined,
    };
    const counter = new FallbackRateLimitCounter(primary, new MemoryRateLimitCounter());
    expect((await counter.incr('a', 60_000)).current).toBe(1);
    down = false;
    expect((await counter.incr('a', 60_000)).current).toBe(41);
  });
});

describe('the Fastify store adapter', () => {
  it('counts under the global name, and a route child counts separately under its route', async () => {
    const redis = new FakeRedis();
    const store = new FastifyRateLimitStore(new RedisRateLimitCounter(redis, 'flow:rl:'));
    const incr = (s: FastifyRateLimitStore, key: string, windowMs: number) =>
      new Promise<{ current: number; ttl: number }>((resolve, reject) =>
        s.incr(key, (err, result) => (err || !result ? reject(err ?? new Error('no result')) : resolve(result)), windowMs),
      );
    expect(await incr(store, '1.2.3.4', 60_000)).toEqual({ current: 1, ttl: 60_000 });
    const login = store.child({ routeInfo: { method: 'POST', url: '/api/v1/auth/login' } });
    // The same address on the sign-in route starts its own count: the stricter limit is not the global one.
    expect(await incr(login, '1.2.3.4', 60_000)).toEqual({ current: 1, ttl: 60_000 });
    expect(await incr(login, '1.2.3.4', 60_000)).toEqual({ current: 2, ttl: 60_000 });
    expect(redis.keys).toEqual([
      'flow:rl:http:global:1.2.3.4',
      'flow:rl:http:POST /api/v1/auth/login:1.2.3.4',
      'flow:rl:http:POST /api/v1/auth/login:1.2.3.4',
    ]);
  });
});

describe('the webhook throttle over a shared counter', () => {
  it('allows up to the limit across replicas and refuses the next', async () => {
    const redis = new FakeRedis();
    const counter = new RedisRateLimitCounter(redis, 'flow:rl:');
    const one = new CounterRateLimiter(counter, 2, 60_000, 'webhook:');
    const another = new CounterRateLimiter(counter, 2, 60_000, 'webhook:');
    expect(await one.allow('token-hash')).toBe(true);
    expect(await another.allow('token-hash')).toBe(true);
    expect(await one.allow('token-hash')).toBe(false);
    expect(redis.keys[0]).toBe('flow:rl:webhook:token-hash');
  });
});

describe('counter ping, for readiness', () => {
  it('memory always answers, Redis answers PONG, and the fallback reports the primary', async () => {
    await expect(new MemoryRateLimitCounter().ping()).resolves.toBe(true);
    await expect(new RedisRateLimitCounter(new FakeRedis(), 'flow:rl:').ping()).resolves.toBe(true);

    const down: RateLimitCounter = {
      incr: async () => {
        throw new Error('down');
      },
      ping: async () => {
        throw new Error('down');
      },
      close: async () => undefined,
    };
    const fallback = new FallbackRateLimitCounter(down, new MemoryRateLimitCounter());
    // Counting still falls back, but readiness must see the primary is dead.
    await expect(fallback.ping()).resolves.toBe(false);
    expect((await fallback.incr('a', 60_000)).current).toBe(1);
  });
});
