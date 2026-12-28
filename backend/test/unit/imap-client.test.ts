import { describe, expect, it } from 'vitest';
import { buildImapConfig, type ImapEnv } from '../../src/config/imap-config.js';
import {
  ImapError, NodeImapTransport, type ImapSocket,
} from '../../src/application/productivity/imap-client.js';

/** A scripted in-memory IMAP server: no network, answers each command line. */
class FakeSocket implements ImapSocket {
  written: string[] = [];
  destroyed = false;
  private dataListeners: ((chunk: Buffer) => void)[] = [];

  constructor(private readonly answer: (command: string) => string | null) {}

  greet(text = '* OK ready\r\n'): void {
    this.emit(text);
  }

  private emit(text: string): void {
    for (const listener of this.dataListeners) listener(Buffer.from(text));
  }

  write(data: string): void {
    this.written.push(data);
    const reply = this.answer(data.trim());
    if (reply !== null) queueMicrotask(() => this.emit(reply));
  }

  destroy(): void {
    this.destroyed = true;
  }

  on(event: 'data' | 'error' | 'close', listener: never): void {
    if (event === 'data') this.dataListeners.push(listener);
  }
}

const env: ImapEnv = {
  EMAIL_IMAP_ENABLED: 'true', EMAIL_IMAP_HOST: 'imap.example.com', EMAIL_IMAP_PORT: 993,
  EMAIL_IMAP_TLS: 'implicit', EMAIL_IMAP_ALLOW_PLAINTEXT: 'false',
  EMAIL_IMAP_USER: 'papers@example.com', EMAIL_IMAP_PASSWORD: 'p"ass\\word',
  EMAIL_IMAP_POLL_SECONDS: 60, EMAIL_IMAP_MAX_MESSAGES: 10,
  EMAIL_IMAP_MAX_BYTES: 1_000_000, EMAIL_IMAP_TIMEOUT_MS: 5_000,
  EMAIL_IMAP_REQUIRE_SENDER_AUTH: 'true',
};
const config = buildImapConfig(env);

const RAW = 'From: sara@company.example\r\nSubject: [CDV] Supplies\r\n\r\namount: 10\r\n';

function server(overrides: { [verb: string]: string } = {}): FakeSocket {
  const socket = new FakeSocket((command) => {
    const tag = command.split(' ')[0]!;
    const verb = command.slice(tag.length + 1).split(' ')[0]!.toUpperCase();
    if (overrides[verb]) return overrides[verb]!.replaceAll('{tag}', tag);
    switch (verb) {
      case 'LOGIN': return `${tag} OK logged in\r\n`;
      case 'SELECT': return `* 3 EXISTS\r\n${tag} OK [READ-WRITE] selected\r\n`;
      case 'UID': {
        if (command.includes('SEARCH')) return `* SEARCH 7 8 9\r\n${tag} OK done\r\n`;
        if (command.includes('RFC822.SIZE')) return `* 1 FETCH (UID 7 RFC822.SIZE ${RAW.length})\r\n${tag} OK done\r\n`;
        if (command.includes('BODY.PEEK')) return `* 1 FETCH (UID 7 BODY[] {${RAW.length}}\r\n${RAW})\r\n${tag} OK done\r\n`;
        return `${tag} OK stored\r\n`;
      }
      case 'LOGOUT': return `* BYE bye\r\n${tag} OK done\r\n`;
      default: return `${tag} BAD unknown\r\n`;
    }
  });
  setTimeout(() => socket.greet(), 0);
  return socket;
}

describe('imap client protocol', () => {
  it('logs in with escaped credentials, selects, searches, fetches and marks seen', async () => {
    const socket = server();
    const transport = new NodeImapTransport(async () => ({ socket }));
    const session = await transport.connect(config);
    expect(socket.written[0]).toContain('LOGIN "papers@example.com" "p\\"ass\\\\word"');
    expect(socket.written[1]).toContain('SELECT "INBOX"');
    expect(await session.listUnseen(2)).toEqual([7, 8]);
    expect((await session.fetchRaw(7, 1_000_000)).toString()).toBe(RAW);
    await session.markSeen(7);
    expect(socket.written.at(-1)).toContain('UID STORE 7 +FLAGS.SILENT (\\Seen)');
    await session.close();
    expect(socket.destroyed).toBe(true);
  });

  it('refuses an oversize message by size before downloading the body', async () => {
    const socket = server();
    const session = await new NodeImapTransport(async () => ({ socket })).connect(config);
    await expect(session.fetchRaw(7, 10)).rejects.toMatchObject({ category: 'oversize' });
    expect(socket.written.some((line) => line.includes('BODY.PEEK'))).toBe(false);
  });

  it('maps a refused login to the auth category without server text', async () => {
    const socket = server({ LOGIN: '{tag} NO [AUTHENTICATIONFAILED] papers@example.com bad\r\n' });
    const err = await new NodeImapTransport(async () => ({ socket })).connect(config).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ImapError);
    expect((err as ImapError).category).toBe('auth');
    expect((err as Error).message).not.toContain('papers@example.com');
  });

  it('refuses a read-only mailbox, where processed mail could not be marked', async () => {
    const socket = server({ SELECT: '* OK [READ-ONLY] selected\r\n{tag} OK selected\r\n' });
    await expect(new NodeImapTransport(async () => ({ socket })).connect(config))
      .rejects.toMatchObject({ category: 'mailbox' });
  });

  it('requires STARTTLS to be offered before login in starttls mode', async () => {
    const socket = server({ CAPABILITY: '* CAPABILITY IMAP4rev1\r\n{tag} OK done\r\n' });
    const starttls = buildImapConfig({ ...env, EMAIL_IMAP_TLS: 'starttls', EMAIL_IMAP_PORT: 143 });
    await expect(new NodeImapTransport(async () => ({ socket, upgradeToTls: async () => socket })).connect(starttls))
      .rejects.toMatchObject({ category: 'tls' });
    expect(socket.written.some((line) => line.includes('LOGIN'))).toBe(false);
  });
});
