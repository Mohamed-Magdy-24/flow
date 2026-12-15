import type { RateLimiter } from '../../application/ports.js';
import type { RateLimitCounter } from '../rate-limit/rate-limit-store.js';

/**
 * A per-key counter in a fixed window, held in this process. The public webhook route is guarded by
 * it so one token cannot be used to hammer the installation. In production the same limit counts
 * through the shared rate-limit counter below, so it follows REDIS_URL like every other limit; this
 * in-process form remains for tests and as the memory counter's shape.
 */
export class FixedWindowLimiter implements RateLimiter {
  private readonly windows = new Map<string, { start: number; count: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = () => Date.now(),
  ) {}

  async allow(key: string): Promise<boolean> {
    const at = this.now();
    const current = this.windows.get(key);
    if (!current || at - current.start >= this.windowMs) {
      this.windows.set(key, { start: at, count: 1 });
      if (this.windows.size > 10_000) this.sweep(at);
      return true;
    }
    if (current.count >= this.max) return false;
    current.count += 1;
    return true;
  }

  private sweep(at: number): void {
    for (const [key, window] of this.windows) if (at - window.start >= this.windowMs) this.windows.delete(key);
  }
}

/** The same fixed-window limit, counted wherever the installation counts its rate limits. */
export class CounterRateLimiter implements RateLimiter {
  constructor(
    private readonly counter: RateLimitCounter,
    private readonly max: number,
    private readonly windowMs: number,
    private readonly keyPrefix: string,
  ) {}

  async allow(key: string): Promise<boolean> {
    const { current } = await this.counter.incr(`${this.keyPrefix}${key}`, this.windowMs);
    return current <= this.max;
  }
}
