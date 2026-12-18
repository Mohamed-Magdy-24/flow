import { Redis } from 'ioredis';

/**
 * Where rate-limit counters live.
 *
 * One counter abstraction serves every limit in the installation: the HTTP limits (global,
 * sign-in, and the stricter per-route ones, through the Fastify adapter below) and the automation
 * webhook throttle. Two implementations:
 *
 *   - memory: counters in this process. Correct for the bundled single-container deployment, and
 *     the default — no extra service to run.
 *   - Redis: counters in a shared Redis (REDIS_URL), so several API replicas count against one
 *     limit instead of each allowing its own. This is the scale-out switch; nothing else changes.
 *
 * If Redis stops answering, counting falls back to this process's memory and says so once in the
 * log. The alternative — refusing every request because the limiter is down — turns a Redis outage
 * into a full outage; the fallback keeps a per-process limit in force, which is weaker than the
 * shared one (each replica allows its own) but never absent. When Redis answers again, counting
 * returns to it on the next request; the memory counters from the outage are simply left to expire.
 *
 * Windows are fixed, not sliding: a counter starts when its first request arrives and resets whole
 * when the window ends. That matches what the in-process limiter always did, so switching stores
 * does not change the shape of a limit, only who shares it.
 */

export interface RateLimitCount {
  /** Requests counted in the current window, including this one. */
  readonly current: number;
  /** Milliseconds until the window resets. */
  readonly ttlMs: number;
}

export interface RateLimitCounter {
  incr(key: string, windowMs: number): Promise<RateLimitCount>;
  /** True when the store itself answers. Readiness reports it; counting falls back either way. */
  ping(): Promise<boolean>;
  /** Releases the underlying connection, when there is one. */
  close(): Promise<void>;
}

/** Fixed-window counters in this process. */
export class MemoryRateLimitCounter implements RateLimitCounter {
  private readonly windows = new Map<string, { start: number; count: number }>();

  constructor(private readonly now: () => number = () => Date.now()) {}

  async incr(key: string, windowMs: number): Promise<RateLimitCount> {
    const at = this.now();
    const current = this.windows.get(key);
    if (!current || at - current.start >= windowMs) {
      this.windows.set(key, { start: at, count: 1 });
      if (this.windows.size > 10_000) this.sweep(at, windowMs);
      return { current: 1, ttlMs: windowMs };
    }
    current.count += 1;
    return { current: current.count, ttlMs: Math.max(0, current.start + windowMs - at) };
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async close(): Promise<void> {}

  private sweep(at: number, windowMs: number): void {
    for (const [key, window] of this.windows) if (at - window.start >= windowMs) this.windows.delete(key);
  }
}

/** The slice of a Redis client the counter needs; a fake with this shape is enough to test it. */
export interface RedisEvalClient {
  eval(script: string, numberOfKeys: number, ...args: (string | number)[]): Promise<unknown>;
  quit(): Promise<unknown>;
}

/**
 * Increment and expiry in one script, so two replicas racing on a fresh key cannot leave it
 * without a TTL (a counter that never resets would lock its key out for good).
 */
const INCR_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {current, ttl}
`;

/** Fixed-window counters in a shared Redis, under one key prefix. */
export class RedisRateLimitCounter implements RateLimitCounter {
  constructor(
    private readonly client: RedisEvalClient,
    private readonly keyPrefix: string,
  ) {}

  async incr(key: string, windowMs: number): Promise<RateLimitCount> {
    const reply = (await this.client.eval(INCR_SCRIPT, 1, `${this.keyPrefix}${key}`, windowMs)) as [number, number];
    return { current: Number(reply[0]), ttlMs: Number(reply[1]) };
  }

  async ping(): Promise<boolean> {
    const reply = await this.client.eval("return redis.call('PING')", 0);
    return reply === 'PONG';
  }

  async close(): Promise<void> {
    await this.client.quit().catch(() => undefined);
  }
}

/** Counts in the primary store, and in memory while the primary is not answering. */
export class FallbackRateLimitCounter implements RateLimitCounter {
  private warned = false;

  constructor(
    private readonly primary: RateLimitCounter,
    private readonly fallback: RateLimitCounter,
    private readonly onFallback: (error: Error) => void = () => undefined,
  ) {}

  async incr(key: string, windowMs: number): Promise<RateLimitCount> {
    try {
      return await this.primary.incr(key, windowMs);
    } catch (err) {
      if (!this.warned) {
        this.warned = true;
        this.onFallback(err instanceof Error ? err : new Error(String(err)));
      }
      return this.fallback.incr(key, windowMs);
    }
  }

  /** The primary's answer, not the fallback's: readiness must see a dead Redis as degraded. */
  async ping(): Promise<boolean> {
    try {
      return await this.primary.ping();
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.primary.close();
    await this.fallback.close();
  }
}

/**
 * The counter this installation counts with: Redis when REDIS_URL is set, memory otherwise.
 * The Redis client is told not to queue commands while disconnected, so an outage reaches the
 * fallback immediately instead of hanging requests behind a reconnect.
 */
export function createRateLimitCounter(config: { redisUrl: string | null; rateLimitKeyPrefix: string }): RateLimitCounter {
  if (!config.redisUrl) return new MemoryRateLimitCounter();
  const client = new Redis(config.redisUrl, {
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 2_000,
  });
  // Connection errors are reported through the fallback warning, once; an unhandled 'error'
  // event would take the process down for a limiter outage.
  client.on('error', () => undefined);
  return new FallbackRateLimitCounter(new RedisRateLimitCounter(client, config.rateLimitKeyPrefix), new MemoryRateLimitCounter(), (err) => {
    console.warn(`[flow] rate-limit Redis is not answering (${err.message}); counting in this process until it does`);
  });
}

interface FastifyStoreRouteOptions {
  method?: string | string[];
  url?: string;
  routeInfo?: { method?: string | string[]; url?: string };
}

/**
 * The @fastify/rate-limit store contract over a counter. The plugin builds one store for the
 * global limit and a child per route that carries its own; the child counts under its route's
 * name, so a stricter sign-in limit and the global limit never share a counter for the same
 * address — and the name is the route itself, so every replica derives the same key. The window
 * and maximum arrive with each increment; the maximum is the plugin's business, the store counts.
 */
export class FastifyRateLimitStore {
  constructor(
    private readonly counter: RateLimitCounter,
    private readonly keyPrefix: string = 'http:global:',
  ) {}

  incr(key: string, callback: (error: Error | null, result?: { current: number; ttl: number }) => void, timeWindow?: number): void {
    const windowMs = typeof timeWindow === 'number' && timeWindow > 0 ? timeWindow : 60_000;
    this.counter.incr(`${this.keyPrefix}${key}`, windowMs).then(
      (result) => callback(null, { current: result.current, ttl: result.ttlMs }),
      (err: unknown) => callback(err instanceof Error ? err : new Error(String(err))),
    );
  }

  child(routeOptions: FastifyStoreRouteOptions): FastifyRateLimitStore {
    const route = routeOptions.routeInfo ?? routeOptions;
    const method = Array.isArray(route.method) ? route.method.join(',') : (route.method ?? '');
    const url = route.url ?? '';
    return new FastifyRateLimitStore(this.counter, `http:${method} ${url}:`);
  }
}

/**
 * The store class the plugin is registered with. The plugin constructs it with the registration
 * options, so the counter is bound here rather than passed through the plugin.
 */
export function rateLimitStoreClass(counter: RateLimitCounter): new () => FastifyRateLimitStore {
  return class BoundRateLimitStore extends FastifyRateLimitStore {
    constructor() {
      super(counter);
    }
  };
}
