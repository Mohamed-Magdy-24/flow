/**
 * A circuit breaker for one outbound dependency (the ETA portal, a NAV/OData source).
 *
 * Timeouts and retry backoff already bound a single call; they do not stop every new call from
 * paying the full timeout against a dependency that is down. After `failureThreshold` consecutive
 * failures the breaker opens: calls fail immediately, without touching the network, for
 * `cooldownMs`. The first call after the cooldown is a single half-open probe — concurrent calls
 * still fail fast while it runs — and its outcome closes the breaker or opens it for another
 * cooldown.
 *
 * What counts as a failure is the caller's call: a thrown error always counts, and `isFailure`
 * lets a returned result count too (an HTTP 5xx/429). A result that is not a failure — including
 * a 4xx business refusal — proves the dependency answered, so it resets the consecutive count.
 *
 * State is per process. With several API replicas each replica opens its own breaker, which is
 * the right granularity: a replica that cannot reach the dependency stops trying, and no shared
 * store is needed to agree on that. Nothing here is a system of record.
 */

export interface CircuitBreakerOptions {
  /** Consecutive failures that open the breaker. */
  readonly failureThreshold?: number;
  /** How long an open breaker fails fast before allowing one probe. */
  readonly cooldownMs?: number;
  /** Clock seam for tests. */
  readonly now?: () => number;
}

export const CIRCUIT_BREAKER_DEFAULTS = { failureThreshold: 5, cooldownMs: 30_000 } as const;

/** Thrown instead of calling a dependency whose breaker is open. The call was not sent. */
export class CircuitOpenError extends Error {
  constructor(
    readonly dependency: string,
    readonly retryAfterMs: number,
  ) {
    super(`${dependency} is not answering, so this call was not sent; try again in ${Math.ceil(retryAfterMs / 1000)}s`);
    this.name = 'CircuitOpenError';
  }
}

export type CircuitState = 'closed' | 'open' | 'half-open';

export class CircuitBreaker {
  private readonly failureThreshold: number;
  private readonly cooldownMs: number;
  private readonly now: () => number;
  private consecutiveFailures = 0;
  private openUntilMs = 0;
  private probeInFlight = false;

  constructor(
    private readonly dependency: string,
    options: CircuitBreakerOptions = {},
  ) {
    this.failureThreshold = options.failureThreshold ?? CIRCUIT_BREAKER_DEFAULTS.failureThreshold;
    this.cooldownMs = options.cooldownMs ?? CIRCUIT_BREAKER_DEFAULTS.cooldownMs;
    this.now = options.now ?? (() => Date.now());
    if (!Number.isInteger(this.failureThreshold) || this.failureThreshold < 1) {
      throw new RangeError('circuit breaker failureThreshold must be a positive integer');
    }
    if (!(this.cooldownMs > 0)) throw new RangeError('circuit breaker cooldownMs must be positive');
  }

  get state(): CircuitState {
    if (this.probeInFlight) return 'half-open';
    if (this.openUntilMs === 0) return 'closed';
    return this.now() < this.openUntilMs ? 'open' : 'half-open';
  }

  /**
   * Runs one call through the breaker. A thrown error counts as a failure and is rethrown; a
   * returned result counts only when `isFailure` says so, and is returned either way, so the
   * caller's own handling of that result (recording it, dead-lettering it) is unchanged.
   */
  async run<T>(call: () => Promise<T>, isFailure: (result: T) => boolean = () => false): Promise<T> {
    const at = this.now();
    if (at < this.openUntilMs || this.probeInFlight) {
      throw new CircuitOpenError(this.dependency, Math.max(0, this.openUntilMs - at));
    }
    // The first call after a cooldown is the probe; everyone else waits for its verdict.
    const probing = this.openUntilMs > 0;
    if (probing) this.probeInFlight = true;
    try {
      const result = await call();
      if (isFailure(result)) this.recordFailure();
      else this.recordSuccess();
      return result;
    } catch (err) {
      this.recordFailure();
      throw err;
    } finally {
      if (probing) this.probeInFlight = false;
    }
  }

  private recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.openUntilMs = 0;
  }

  private recordFailure(): void {
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= this.failureThreshold) {
      this.openUntilMs = this.now() + this.cooldownMs;
    }
  }
}

/**
 * One breaker per key (an origin, an environment), created on first use. Bounded: source
 * addresses are configuration, but a cap keeps a pathological configuration from growing the
 * map without limit; the oldest breaker is simply forgotten and recreated closed if needed.
 */
export class CircuitBreakers {
  private readonly breakers = new Map<string, CircuitBreaker>();

  constructor(
    private readonly options: CircuitBreakerOptions = {},
    private readonly maxKeys = 200,
  ) {}

  for(key: string, dependency: string): CircuitBreaker {
    const existing = this.breakers.get(key);
    if (existing) return existing;
    const breaker = new CircuitBreaker(dependency, this.options);
    this.breakers.set(key, breaker);
    while (this.breakers.size > this.maxKeys) {
      const oldest = this.breakers.keys().next().value as string;
      this.breakers.delete(oldest);
    }
    return breaker;
  }
}

/** An HTTP answer that means the dependency itself is failing, not that it refused the request. */
export function isDependencyFailureStatus(status: number): boolean {
  return status === 429 || status >= 500;
}
