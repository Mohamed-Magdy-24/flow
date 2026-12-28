/**
 * Operator alerts for the 2am cases: a burst of server errors or a burst of
 * failed sign-ins. Events are counted in a rolling window; crossing the
 * threshold posts one small JSON notice to the operator's webhook (any
 * chat/pager bridge that accepts a POST), then stays quiet for the cooldown
 * so an outage cannot turn into an alert flood or a spending surprise.
 *
 * The payload carries counts only — never user data, addresses, or error
 * text. Alerting must never break the request path: every failure here is
 * swallowed after counting.
 */
import { operatorDestination } from '../../domain/approved-destination.js';
import { pinnedRequest } from '../../shared/pinned-outbound.js';

export type AlertKind = 'server_errors' | 'auth_failures';

export interface AlertSinkOptions {
  webhookUrl: string | null;
  thresholds: { [K in AlertKind]: number };
  windowMs?: number;
  cooldownMs?: number;
  timeoutMs?: number;
  now?: () => number;
  send?: (url: string, body: string, timeoutMs: number) => Promise<void>;
}

const DEFAULT_WINDOW_MS = 5 * 60_000;
const DEFAULT_COOLDOWN_MS = 15 * 60_000;

async function postJson(url: string, body: string, timeoutMs: number): Promise<void> {
  // The alert webhook is operator configuration, so it is an operator
  // destination — but still pinned: judged DNS, no redirect leaves it, and
  // a metadata address in configuration is refused like anywhere else.
  await pinnedRequest(url, {
    destination: operatorDestination(url),
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export class AlertSink {
  private readonly events = new Map<AlertKind, number[]>();
  private readonly lastSent = new Map<AlertKind, number>();
  private readonly windowMs: number;
  private readonly cooldownMs: number;
  private readonly timeoutMs: number;
  private readonly now: () => number;
  private readonly send: NonNullable<AlertSinkOptions['send']>;

  constructor(private readonly options: AlertSinkOptions) {
    this.windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
    this.cooldownMs = options.cooldownMs ?? DEFAULT_COOLDOWN_MS;
    this.timeoutMs = options.timeoutMs ?? 3_000;
    this.now = options.now ?? Date.now;
    this.send = options.send ?? postJson;
  }

  get enabled(): boolean {
    return this.options.webhookUrl !== null;
  }

  /** Record one event; fire-and-forget, never throws into the request path. */
  record(kind: AlertKind): void {
    if (!this.enabled) return;
    const at = this.now();
    const recent = (this.events.get(kind) ?? []).filter((t) => at - t < this.windowMs);
    recent.push(at);
    this.events.set(kind, recent);
    if (recent.length < this.options.thresholds[kind]) return;
    if (at - (this.lastSent.get(kind) ?? -Infinity) < this.cooldownMs) return;
    this.lastSent.set(kind, at);
    this.events.set(kind, []);
    const body = JSON.stringify({
      service: 'flow',
      kind,
      count: recent.length,
      windowMinutes: Math.round(this.windowMs / 60_000),
      at: new Date(at).toISOString(),
    });
    void this.send(this.options.webhookUrl as string, body, this.timeoutMs).catch(() => undefined);
  }
}
