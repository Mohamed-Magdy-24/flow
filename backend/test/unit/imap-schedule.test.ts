import { describe, expect, it, vi } from 'vitest';
import { buildImapConfig, type ImapEnv } from '../../src/config/imap-config.js';
import { scheduleImapPoller } from '../../src/application/productivity/imap-schedule.js';
import type { ImapPollResult } from '../../src/application/productivity/imap-poller.js';

const env: ImapEnv = {
  EMAIL_IMAP_ENABLED: 'true', EMAIL_IMAP_HOST: 'imap.example.com',
  EMAIL_IMAP_USER: 'papers@example.com', EMAIL_IMAP_PASSWORD: 'not-a-real-secret',
  EMAIL_IMAP_PORT: 993, EMAIL_IMAP_TLS: 'implicit',
  EMAIL_IMAP_ALLOW_PLAINTEXT: 'false', EMAIL_IMAP_POLL_SECONDS: 45,
  EMAIL_IMAP_MAX_MESSAGES: 10, EMAIL_IMAP_MAX_BYTES: 1_000_000, EMAIL_IMAP_TIMEOUT_MS: 30_000,
  EMAIL_IMAP_REQUIRE_SENDER_AUTH: 'true',
};

const result = (over: Partial<ImapPollResult> = {}): ImapPollResult => ({
  ran: true, unseen: 1, created: 1, replayed: 0, failed: 0, oversize: 0,
  lastErrorCategory: null, ...over,
});

function harness(over: Partial<ImapEnv> = {}, poll: () => Promise<ImapPollResult> = async () => result()) {
  const pollOnce = vi.fn(poll);
  const withPollLease = vi.fn(async (job: () => Promise<void>) => { await job(); return true; });
  const every = vi.fn();
  const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  scheduleImapPoller({
    config: buildImapConfig({ ...env, ...over }),
    poller: { pollOnce },
    withPollLease,
    every,
    runAsSystem: async (job) => job(),
    log,
  });
  return { pollOnce, withPollLease, every, log };
}

describe('imap schedule', () => {
  it('does nothing while disabled or unconfigured', async () => {
    for (const over of [{ EMAIL_IMAP_ENABLED: 'false' }, { EMAIL_IMAP_HOST: undefined }]) {
      const h = harness(over);
      await Promise.resolve();
      expect(h.pollOnce).not.toHaveBeenCalled();
      expect(h.every).not.toHaveBeenCalled();
    }
  });

  it('polls once immediately under the lease, then on the configured interval', async () => {
    const h = harness();
    await vi.waitFor(() => expect(h.pollOnce).toHaveBeenCalledTimes(1));
    expect(h.withPollLease).toHaveBeenCalledTimes(1);
    expect(h.every).toHaveBeenCalledWith(45_000, expect.any(Function));
    expect(h.log.info).toHaveBeenCalledWith(result(), 'imap poll');
    const tick = h.every.mock.calls[0]![1] as () => Promise<unknown>;
    await tick();
    expect(h.pollOnce).toHaveBeenCalledTimes(2);
  });

  it('stays quiet on an empty poll and logs a lease failure instead of throwing', async () => {
    const quiet = harness({}, async () => result({ created: 0, unseen: 0 }));
    await vi.waitFor(() => expect(quiet.pollOnce).toHaveBeenCalledTimes(1));
    expect(quiet.log.info).not.toHaveBeenCalled();

    const failing = harness({}, async () => { throw new Error('mailbox down'); });
    await vi.waitFor(() => expect(failing.log.error).toHaveBeenCalledTimes(1));
    expect(failing.log.error.mock.calls[0]![1]).toBe('imap poll failed');
  });

  it('warns when plaintext was explicitly allowed', async () => {
    const h = harness({ EMAIL_IMAP_TLS: 'none', EMAIL_IMAP_ALLOW_PLAINTEXT: 'true' });
    await vi.waitFor(() => expect(h.pollOnce).toHaveBeenCalledTimes(1));
    expect(h.log.warn).toHaveBeenCalledWith(expect.stringContaining('EMAIL_IMAP_TLS=none'));
  });
});
