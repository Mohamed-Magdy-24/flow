import type { ImapConfig } from '../../config/imap-config.js';
import type { ImapPoller } from './imap-poller.js';

/**
 * The single-instance lease a poll tick runs under, supplied by the
 * composition root (main.ts binds it to the Postgres advisory lock).
 * Resolves false when another replica holds the lease and the tick
 * was skipped, true when the job ran.
 */
export type PollLeasePort = (job: () => Promise<void>) => Promise<boolean>;

/**
 * Scheduling for the mailbox poller (#55), called from main.ts like every
 * other periodic job: only when the operator enabled and configured it, one
 * poll immediately, then every pollSeconds. The lease is the
 * single-instance guard — one replica polls the mailbox, the rest skip the
 * tick — and the poller itself backs off after failures. Logs carry counts
 * and an error category only, never a sender, subject, host, user or
 * password.
 */
export function scheduleImapPoller(deps: {
  config: ImapConfig;
  poller: Pick<ImapPoller, 'pollOnce'>;
  withPollLease: PollLeasePort;
  every: (intervalMs: number, job: () => Promise<unknown>) => unknown;
  runAsSystem: <T>(job: () => Promise<T>) => Promise<T>;
  log: {
    info: (obj: unknown, msg: string) => void;
    warn: (msg: string) => void;
    error: (obj: unknown, msg: string) => void;
  };
}): void {
  const { config, poller, withPollLease, every, runAsSystem, log } = deps;
  if (!config.enabled || !config.configured) return;
  if (config.tls === 'none') {
    log.warn('=== EMAIL_IMAP_TLS=none with plaintext explicitly allowed: mailbox credentials cross the network unencrypted. Local test mailbox only ===');
  }
  const pollMailbox = () =>
    withPollLease(async () => {
      const r = await poller.pollOnce();
      if (r.ran && r.created + r.replayed + r.failed > 0) log.info(r, 'imap poll');
    }).catch((err: unknown) => log.error({ err }, 'imap poll failed'));
  void runAsSystem(pollMailbox);
  every(config.pollSeconds * 1000, pollMailbox);
}
