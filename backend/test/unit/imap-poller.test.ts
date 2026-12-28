import { describe, expect, it, vi } from 'vitest';
import { buildImapConfig, imapConfigIssues, type ImapEnv } from '../../src/config/imap-config.js';
import { ImapError, type ImapSession, type ImapTransport } from '../../src/application/productivity/imap-client.js';
import { ImapPoller } from '../../src/application/productivity/imap-poller.js';
import { EmailPaperError, senderAuthPasses } from '../../src/application/productivity/email-paper-service.js';
import { forbidden } from '../../src/shared/errors.js';

const baseEnv: ImapEnv = {
  EMAIL_IMAP_ENABLED: 'false', EMAIL_IMAP_PORT: 993, EMAIL_IMAP_TLS: 'implicit',
  EMAIL_IMAP_ALLOW_PLAINTEXT: 'false', EMAIL_IMAP_POLL_SECONDS: 60,
  EMAIL_IMAP_MAX_MESSAGES: 10, EMAIL_IMAP_MAX_BYTES: 1_000_000, EMAIL_IMAP_TIMEOUT_MS: 30_000,
  EMAIL_IMAP_REQUIRE_SENDER_AUTH: 'true',
};
const configuredEnv: ImapEnv = {
  ...baseEnv, EMAIL_IMAP_ENABLED: 'true', EMAIL_IMAP_HOST: 'imap.example.com',
  EMAIL_IMAP_USER: 'papers@example.com', EMAIL_IMAP_PASSWORD: 'not-a-real-secret',
};

describe('imap config', () => {
  it('is disabled and unconfigured by default, with no issues', () => {
    const config = buildImapConfig(baseEnv);
    expect(config.enabled).toBe(false);
    expect(config.configured).toBe(false);
    expect(config.missing).toEqual(['EMAIL_IMAP_HOST', 'EMAIL_IMAP_USER', 'EMAIL_IMAP_PASSWORD']);
    expect(imapConfigIssues(baseEnv)).toEqual([]);
  });
  it('refuses half a mailbox, enabled-without-mailbox, and plaintext without the opt-out', () => {
    expect(imapConfigIssues({ ...baseEnv, EMAIL_IMAP_HOST: 'imap.example.com' }))
      .toEqual(['EMAIL_IMAP_USER', 'EMAIL_IMAP_PASSWORD']);
    expect(imapConfigIssues({ ...baseEnv, EMAIL_IMAP_ENABLED: 'true' }))
      .toEqual(['EMAIL_IMAP_HOST', 'EMAIL_IMAP_USER', 'EMAIL_IMAP_PASSWORD']);
    expect(imapConfigIssues({ ...configuredEnv, EMAIL_IMAP_TLS: 'none' })).toEqual(['EMAIL_IMAP_ALLOW_PLAINTEXT']);
    expect(imapConfigIssues({ ...configuredEnv, EMAIL_IMAP_TLS: 'none', EMAIL_IMAP_ALLOW_PLAINTEXT: 'true' })).toEqual([]);
    expect(imapConfigIssues({ ...configuredEnv, EMAIL_IMAP_HOST: 'https://imap.example.com/x' })).toEqual(['EMAIL_IMAP_HOST']);
    expect(imapConfigIssues(configuredEnv)).toEqual([]);
  });
});

class FakeSession implements ImapSession {
  marked: number[] = [];
  constructor(private readonly messages: Map<number, string>, private readonly failMark = false) {}
  async listUnseen(limit: number): Promise<number[]> {
    return [...this.messages.keys()].slice(0, limit);
  }
  async fetchRaw(uid: number, maxBytes: number): Promise<Buffer> {
    const raw = Buffer.from(this.messages.get(uid) ?? '');
    if (raw.length > maxBytes) throw new ImapError('oversize', 'too large');
    return raw;
  }
  async markSeen(uid: number): Promise<void> {
    if (this.failMark) throw new ImapError('protocol', 'store refused');
    this.marked.push(uid);
  }
  async close(): Promise<void> {}
}

const okIngest = vi.fn(async (_raw: string) => ({ document: { id: 'd1' }, replayed: false, attachments: [] }));

function pollerWith(session: FakeSession, ingest = okIngest, env: ImapEnv = configuredEnv, now?: () => Date) {
  const transport: ImapTransport = { connect: vi.fn(async () => session) };
  return { poller: new ImapPoller(buildImapConfig(env), transport, ingest, now), transport };
}

describe('imap poller', () => {
  it('never connects while disabled or unconfigured', async () => {
    const session = new FakeSession(new Map([[1, 'raw']]));
    const disabled = pollerWith(session, okIngest, { ...configuredEnv, EMAIL_IMAP_ENABLED: 'false' });
    expect(await disabled.poller.pollOnce()).toMatchObject({ ran: false, reason: 'disabled' });
    expect(disabled.transport.connect).not.toHaveBeenCalled();
    const bare = pollerWith(session, okIngest, { ...baseEnv, EMAIL_IMAP_ENABLED: 'true' });
    expect(await bare.poller.pollOnce()).toMatchObject({ ran: false, reason: 'not_configured' });
    expect(bare.transport.connect).not.toHaveBeenCalled();
  });

  it('marks seen only after the paper exists; a refusal stays unseen', async () => {
    const session = new FakeSession(new Map([[1, 'good'], [2, 'bad'], [3, 'good-again']]));
    const ingest = vi.fn(async (raw: string) => {
      if (raw === 'bad') throw new EmailPaperError('sender_unknown', forbidden('nope'));
      return { document: { id: 'd' }, replayed: raw === 'good-again', attachments: [] };
    });
    const { poller } = pollerWith(session, ingest);
    const result = await poller.pollOnce();
    expect(result).toMatchObject({ ran: true, unseen: 3, created: 1, replayed: 1, failed: 1, lastErrorCategory: 'sender_unknown' });
    expect(session.marked).toEqual([1, 3]);
    const status = poller.status();
    expect(status).toMatchObject({ configured: true, enabled: true, lastErrorCategory: 'sender_unknown' });
    expect(JSON.stringify(status)).not.toContain('not-a-real-secret');
    expect(JSON.stringify(status)).not.toContain('papers@example.com');
    expect(JSON.stringify(status)).not.toContain('imap.example.com');
  });

  it('bounds messages per poll and counts oversize without marking it', async () => {
    const big = 'x'.repeat(2_000);
    const session = new FakeSession(new Map([[1, big], [2, 'ok'], [3, 'ok']]));
    const { poller } = pollerWith(session, okIngest, { ...configuredEnv, EMAIL_IMAP_MAX_MESSAGES: 2, EMAIL_IMAP_MAX_BYTES: 1_000 });
    const result = await poller.pollOnce();
    expect(result).toMatchObject({ unseen: 2, created: 1, failed: 1, oversize: 1, lastErrorCategory: 'oversize' });
    expect(session.marked).toEqual([2]);
  });

  it('a failed mark-seen leaves the message for an idempotent replay', async () => {
    const session = new FakeSession(new Map([[1, 'good']]), true);
    const { poller } = pollerWith(session);
    const result = await poller.pollOnce();
    expect(result).toMatchObject({ created: 1, failed: 1, lastErrorCategory: 'mark_seen' });
    expect(session.marked).toEqual([]);
  });

  it('backs off after a connection failure and recovers after the wait', async () => {
    let clock = new Date('2026-12-28T00:00:00Z');
    const session = new FakeSession(new Map());
    let attempts = 0;
    const transport: ImapTransport = {
      connect: vi.fn(async () => {
        attempts += 1;
        if (attempts === 1) throw new ImapError('auth', 'login refused');
        return session;
      }),
    };
    const poller = new ImapPoller(buildImapConfig(configuredEnv), transport, okIngest, () => clock);
    expect(await poller.pollOnce()).toMatchObject({ ran: true, failed: 1, lastErrorCategory: 'auth' });
    expect(poller.status()).toMatchObject({ consecutiveFailures: 1, lastErrorCategory: 'auth' });
    expect(await poller.pollOnce()).toMatchObject({ ran: false, reason: 'backoff' });
    clock = new Date(clock.getTime() + 61_000);
    expect(await poller.pollOnce()).toMatchObject({ ran: true, failed: 0 });
    expect(poller.status()).toMatchObject({ consecutiveFailures: 0, lastErrorCategory: null });
  });
});

describe('sender verification', () => {
  const mail = (authResults: string) => [
    `Authentication-Results: mx.example.com; ${authResults}`,
    'From: Sara <sara@company.example>',
    'Subject: [CDV] Supplies',
    '',
    'amount: 10',
  ].join('\r\n');
  it('accepts DMARC pass and aligned DKIM pass', () => {
    expect(senderAuthPasses(mail('dmarc=pass header.from=company.example'), 'sara@company.example')).toBe(true);
    expect(senderAuthPasses(mail('dkim=pass header.d=company.example'), 'sara@company.example')).toBe(true);
  });
  it('refuses failures, unaligned DKIM, a missing header, and an injected second header', () => {
    expect(senderAuthPasses(mail('dmarc=fail'), 'sara@company.example')).toBe(false);
    expect(senderAuthPasses(mail('dkim=pass header.d=evil.example'), 'sara@company.example')).toBe(false);
    expect(senderAuthPasses('From: sara@company.example\r\n\r\nx', 'sara@company.example')).toBe(false);
    const injected = `Authentication-Results: mx.example.com; dmarc=fail\r\n${mail('dmarc=pass')}`;
    expect(senderAuthPasses(injected, 'sara@company.example')).toBe(false);
  });
});
