/**
 * The wire half of the IMAP client (#55): a buffered line/literal reader and
 * tagged commands over one socket. Errors carry a category only — server
 * text can echo the account name, so it is never propagated.
 */
export type ImapErrorCategory =
  | 'connect' | 'tls' | 'auth' | 'mailbox' | 'protocol' | 'timeout' | 'oversize';

export class ImapError extends Error {
  constructor(readonly category: ImapErrorCategory, message: string) {
    super(message);
    this.name = 'ImapError';
  }
}

/** The slice of a socket the protocol needs; tests drive it with a fake. */
export interface ImapSocket {
  write(data: string): void;
  destroy(): void;
  on(event: 'data', listener: (chunk: Buffer) => void): void;
  on(event: 'error' | 'close', listener: (err?: Error) => void): void;
}

const MAX_LINE_BYTES = 262_144;
export const quoteImapString = (value: string): string => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

interface CommandResult { lines: string[]; literals: Buffer[] }

/** Buffered line/literal reader over one socket; every wait is bounded. */
export class ImapConnection {
  private buffer = Buffer.alloc(0);
  private waiters: (() => void)[] = [];
  private failure: ImapError | null = null;
  private tagSeq = 0;

  constructor(private socket: ImapSocket, private readonly timeoutMs: number) {
    this.attach(socket);
  }

  private attach(socket: ImapSocket): void {
    socket.on('data', (chunk) => {
      this.buffer = Buffer.concat([this.buffer, chunk]);
      this.wake();
    });
    socket.on('error', () => this.fail(new ImapError('connect', 'IMAP connection failed')));
    socket.on('close', () => this.fail(new ImapError('connect', 'IMAP connection closed')));
  }

  /** STARTTLS: the plain socket is wrapped; buffered plaintext must be empty by then. */
  replaceSocket(socket: ImapSocket): void {
    if (this.buffer.length > 0) throw new ImapError('tls', 'Unexpected data before STARTTLS upgrade');
    this.socket = socket;
    this.attach(socket);
  }

  private wake(): void {
    const waiters = this.waiters;
    this.waiters = [];
    for (const waiter of waiters) waiter();
  }

  private fail(err: ImapError): void {
    if (!this.failure) this.failure = err;
    this.wake();
  }

  destroy(): void {
    this.socket.destroy();
  }

  private async take<T>(parse: () => T | null): Promise<T> {
    const deadline = Date.now() + this.timeoutMs;
    for (;;) {
      if (this.failure) throw this.failure;
      const parsed = parse();
      if (parsed !== null) return parsed;
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        this.destroy();
        throw new ImapError('timeout', 'IMAP server did not answer in time');
      }
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, remaining);
        timer.unref();
        this.waiters.push(() => { clearTimeout(timer); resolve(); });
      });
    }
  }

  readLine(): Promise<string> {
    return this.take(() => {
      const end = this.buffer.indexOf('\n');
      if (end === -1) {
        if (this.buffer.length > MAX_LINE_BYTES) {
          this.destroy();
          throw new ImapError('protocol', 'IMAP response line too long');
        }
        return null;
      }
      const line = this.buffer.subarray(0, end).toString('utf8').replace(/\r$/, '');
      this.buffer = this.buffer.subarray(end + 1);
      return line;
    });
  }

  private readExact(count: number): Promise<Buffer> {
    return this.take(() => {
      if (this.buffer.length < count) return null;
      const bytes = Buffer.from(this.buffer.subarray(0, count));
      this.buffer = this.buffer.subarray(count);
      return bytes;
    });
  }

  /** One tagged command; untagged lines and literals are collected, the tag decides. */
  async command(text: string, literalCap: number, refuseAs: ImapErrorCategory = 'protocol'): Promise<CommandResult> {
    this.tagSeq += 1;
    const tag = `A${String(this.tagSeq).padStart(3, '0')}`;
    this.socket.write(`${tag} ${text}\r\n`);
    const lines: string[] = [];
    const literals: Buffer[] = [];
    for (;;) {
      const line = await this.readLine();
      if (line.startsWith(`${tag} `)) {
        const status = line.slice(tag.length + 1).split(' ')[0]?.toUpperCase();
        if (status === 'OK') return { lines, literals };
        throw new ImapError(refuseAs, `IMAP command refused (${status ?? 'no status'})`);
      }
      const literal = /\{(\d+)\}$/.exec(line);
      if (literal) {
        const size = Number(literal[1]);
        if (size > literalCap) {
          this.destroy();
          throw new ImapError('oversize', 'IMAP message exceeds the configured size bound');
        }
        literals.push(await this.readExact(size));
      }
      lines.push(line);
    }
  }
}

