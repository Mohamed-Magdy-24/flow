import type { RateLimiter } from '../../application/ports.js';

/**
 * A per-key counter in a fixed window, held in this process. The public webhook route is guarded by
 * it so one token cannot be used to hammer the installation; like the API-wide limiter, the counters
 * live in memory, which is correct for the single-container deployment and documented as the same
 * follow-up for a multi-replica one.
 */
export class FixedWindowLimiter implements RateLimiter {
  private readonly windows = new Map<string, { start: number; count: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = () => Date.now(),
  ) {}

  allow(key: string): boolean {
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
