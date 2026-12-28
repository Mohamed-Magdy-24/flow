import { connect as netConnect, type Socket } from 'node:net';
import { connect as tlsConnect } from 'node:tls';
import type { ImapConfig } from '../../config/imap-config.js';
import { ImapConnection, ImapError, quoteImapString, type ImapSocket } from './imap-connection.js';

export { ImapError, type ImapErrorCategory, type ImapSocket } from './imap-connection.js';

/**
 * Minimal IMAP client for the email-to-paper poller (#55), on Node built-ins
 * only: no new package for the five commands polling needs (LOGIN, SELECT,
 * UID SEARCH UNSEEN, UID FETCH, UID STORE \Seen). The password only ever
 * goes into the LOGIN command on the wire.
 */
export interface ImapSession {
  /** UIDs of unseen messages, oldest first, at most `limit`. */
  listUnseen(limit: number): Promise<number[]>;
  /** Raw RFC 822 bytes; refuses (oversize) before downloading a too-large message. */
  fetchRaw(uid: number, maxBytes: number): Promise<Buffer>;
  /** Marks the message \Seen. Call only after it became a paper. */
  markSeen(uid: number): Promise<void>;
  close(): Promise<void>;
}

export interface ImapTransport {
  connect(config: ImapConfig): Promise<ImapSession>;
}

export type ImapSocketFactory = (config: ImapConfig) => Promise<{
  socket: ImapSocket;
  /** STARTTLS upgrade of the plain socket; absent when already encrypted. */
  upgradeToTls?: () => Promise<ImapSocket>;
}>;

class NodeImapSession implements ImapSession {
  constructor(private readonly conn: ImapConnection) {}

  async listUnseen(limit: number): Promise<number[]> {
    const { lines } = await this.conn.command('UID SEARCH UNSEEN', 0);
    const search = lines.find((line) => /^\* SEARCH\b/i.test(line));
    if (!search) return [];
    return search.replace(/^\* SEARCH/i, '').trim().split(/\s+/)
      .map((part) => Number(part)).filter((uid) => Number.isInteger(uid) && uid > 0)
      .slice(0, limit);
  }

  async fetchRaw(uid: number, maxBytes: number): Promise<Buffer> {
    // Size first: an oversize message is refused without downloading it, and
    // BODY.PEEK keeps it unseen until the paper exists.
    const sized = await this.conn.command(`UID FETCH ${uid} (RFC822.SIZE)`, 0);
    const size = Number(/RFC822\.SIZE\s+(\d+)/i.exec(sized.lines.join(' '))?.[1] ?? NaN);
    if (Number.isFinite(size) && size > maxBytes) {
      throw new ImapError('oversize', 'IMAP message exceeds the configured size bound');
    }
    const fetched = await this.conn.command(`UID FETCH ${uid} (BODY.PEEK[])`, maxBytes);
    const raw = fetched.literals[0];
    if (!raw) throw new ImapError('protocol', 'IMAP fetch returned no message');
    return raw;
  }

  async markSeen(uid: number): Promise<void> {
    await this.conn.command(`UID STORE ${uid} +FLAGS.SILENT (\\Seen)`, 0);
  }

  async close(): Promise<void> {
    try {
      await this.conn.command('LOGOUT', 0);
    } catch {
      // Best effort: the socket is destroyed either way.
    }
    this.conn.destroy();
  }
}

/** Real sockets: implicit TLS, STARTTLS upgrade, or explicit plaintext. */
const nodeSocketFactory: ImapSocketFactory = async (config) => {
  const host = config.host!;
  const plain = (): Socket => netConnect({ host, port: config.port });
  const waitReady = (socket: Socket, event: string): Promise<Socket> => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { socket.destroy(); reject(new ImapError('timeout', 'IMAP connect timed out')); }, config.timeoutMs);
    timer.unref();
    socket.once(event, () => { clearTimeout(timer); resolve(socket); });
    socket.once('error', () => {
      clearTimeout(timer);
      reject(new ImapError(config.tls === 'implicit' ? 'tls' : 'connect', 'IMAP connection failed'));
    });
  });
  if (config.tls === 'implicit') {
    const socket = await waitReady(tlsConnect({ host, port: config.port, servername: host }), 'secureConnect');
    return { socket };
  }
  const socket = await waitReady(plain(), 'connect');
  if (config.tls === 'none') return { socket };
  return {
    socket,
    upgradeToTls: async () => waitReady(tlsConnect({ socket, servername: host }), 'secureConnect'),
  };
};

export class NodeImapTransport implements ImapTransport {
  constructor(private readonly socketFactory: ImapSocketFactory = nodeSocketFactory) {}

  async connect(config: ImapConfig): Promise<ImapSession> {
    const { socket, upgradeToTls } = await this.socketFactory(config);
    const conn = new ImapConnection(socket, config.timeoutMs);
    try {
      const greeting = await conn.readLine();
      if (/^\* BYE\b/i.test(greeting)) throw new ImapError('connect', 'IMAP server refused the connection');
      const preauthenticated = /^\* PREAUTH\b/i.test(greeting);
      if (!/^\* (OK|PREAUTH)\b/i.test(greeting)) throw new ImapError('protocol', 'IMAP greeting not understood');
      if (config.tls === 'starttls') {
        const caps = await conn.command('CAPABILITY', 0, 'tls');
        if (!caps.lines.join(' ').toUpperCase().includes('STARTTLS')) {
          throw new ImapError('tls', 'IMAP server does not offer STARTTLS');
        }
        await conn.command('STARTTLS', 0, 'tls');
        if (!upgradeToTls) throw new ImapError('tls', 'STARTTLS upgrade unavailable');
        conn.replaceSocket(await upgradeToTls());
      }
      if (!preauthenticated) {
        await conn.command(`LOGIN ${quoteImapString(config.user!)} ${quoteImapString(config.password!)}`, 0, 'auth');
      }
      const selected = await conn.command(`SELECT ${quoteImapString(config.mailbox)}`, 0, 'mailbox');
      if (selected.lines.some((line) => /\[READ-ONLY\]/i.test(line))) {
        throw new ImapError('mailbox', 'IMAP mailbox is read-only; processed mail could not be marked');
      }
      return new NodeImapSession(conn);
    } catch (err) {
      conn.destroy();
      throw err;
    }
  }
}
