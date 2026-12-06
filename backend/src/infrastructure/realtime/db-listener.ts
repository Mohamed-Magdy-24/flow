/** The part of a database client the listener uses. A pg.Client satisfies it; tests pass a fake. */
export interface NotifyClient {
  on(event: 'notification', fn: (msg: { payload?: string }) => void): unknown;
  on(event: 'error', fn: (err: unknown) => void): unknown;
  connect(): Promise<unknown>;
  query(sql: string): Promise<unknown>;
  end(): Promise<void>;
}

export interface DbListenerOptions {
  /** Creates a fresh, unconnected client for each attempt. */
  createClient: () => NotifyClient;
  /** Postgres channel to LISTEN on. Must be a fixed identifier from code, never user input. */
  channel: string;
  retryMinMs: number;
  retryMaxMs: number;
  onNotification: (payload: string | undefined) => void;
  /** Called after a reconnect (not the first connect), so the caller can resync anything missed while down. */
  onReconnected: () => void;
  /** Called whenever the listening state changes (true when a LISTEN connection comes up, false when it is lost or stopped). */
  onStateChange?: (connected: boolean) => void;
  log: { info: (msg: string) => void; warn: (detail: unknown, msg: string) => void };
  /** Random source in [0, 1). Injected so the backoff is testable. */
  random?: () => number;
}

/**
 * Keeps one connection LISTENing on a channel. A dropped connection is replaced after a backoff
 * that doubles up to a cap, with jitter so replicas do not retry in lockstep. Only the current
 * connection can start a retry, so a late error from an old connection cannot start a second chain.
 */
export class DbListener {
  private client: NotifyClient | null = null;
  private timer: NodeJS.Timeout | null = null;
  private attempt = 0;
  private everConnected = false;
  private closed = false;

  constructor(private readonly opts: DbListenerOptions) {
    if (!Number.isInteger(opts.retryMinMs) || opts.retryMinMs < 1) throw new Error('retryMinMs must be a whole number of 1 or more');
    if (opts.retryMaxMs < opts.retryMinMs) throw new Error('retryMaxMs must be at least retryMinMs');
  }

  /** True while a LISTEN connection is up. */
  get connected(): boolean {
    return this.client !== null;
  }

  /** Makes the first attempt. Resolves once that attempt has either connected or scheduled a retry. */
  async start(): Promise<void> {
    await this.connect();
  }

  async stop(): Promise<void> {
    this.closed = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const current = this.client;
    this.client = null;
    if (current) this.opts.onStateChange?.(false);
    await current?.end().catch(() => undefined);
  }

  /** The wait before the next attempt: exponential from the minimum to the maximum, with equal jitter. */
  delayFor(attempt: number): number {
    const exp = Math.min(this.opts.retryMaxMs, this.opts.retryMinMs * 2 ** Math.min(attempt, 30));
    const random = this.opts.random ?? Math.random;
    return Math.round(exp / 2 + (exp / 2) * random());
  }

  private async connect(): Promise<void> {
    if (this.closed) return;
    const client = this.opts.createClient();
    client.on('notification', (msg) => this.opts.onNotification(msg.payload));
    client.on('error', (err) => this.onClientError(client, err));
    try {
      await client.connect();
      await client.query(`LISTEN ${this.opts.channel}`);
      if (this.closed) {
        await client.end().catch(() => undefined);
        return;
      }
      this.client = client;
      const reconnected = this.everConnected;
      this.everConnected = true;
      this.attempt = 0;
      this.opts.log.info(reconnected ? 'realtime listener reconnected' : 'realtime listener connected');
      this.opts.onStateChange?.(true);
      if (reconnected) this.opts.onReconnected();
    } catch (err) {
      await client.end().catch(() => undefined);
      this.opts.log.warn({ err }, 'realtime listener unavailable; retrying');
      this.scheduleRetry();
    }
  }

  private onClientError(client: NotifyClient, err: unknown): void {
    if (this.closed) return;
    if (this.client !== client) {
      // Not the current connection: close it, but it does not own a retry.
      client.end().catch(() => undefined);
      return;
    }
    this.client = null;
    this.opts.log.warn({ err }, 'realtime listener error; reconnecting');
    this.opts.onStateChange?.(false);
    client.end().catch(() => undefined);
    this.scheduleRetry();
  }

  private scheduleRetry(): void {
    if (this.closed || this.timer) return;
    const delay = this.delayFor(this.attempt);
    this.attempt += 1;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.connect();
    }, delay);
    this.timer.unref();
  }
}
