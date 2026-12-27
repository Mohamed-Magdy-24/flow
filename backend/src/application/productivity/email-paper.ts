import { createHash } from 'node:crypto';

/**
 * Email-to-paper parsing. A mailbox poller needs mailbox credentials that only
 * the operator can supply, so ingestion is: an authenticated account (or a
 * mail gateway forwarding on its behalf) posts the raw RFC 822 message and it
 * becomes a draft paper. Nothing here invents a mailbox or a secret.
 *
 * Conventions a sender can use:
 *   Subject: [CDV] Office supplies          -> paper type code in brackets
 *   Body lines:  amount: 1250.50 / currency: EGP / summary: ... / site: <uuid>
 *   Any other `key: value` body line lands in the paper payload.
 */
export interface EmailAttachmentMeta {
  filename: string;
  contentType: string;
}

export interface ParsedEmailPaper {
  messageId: string | null;
  from: string | null;
  subject: string;
  typeCode: string | null;
  summary: string;
  amount: string | null;
  currency: string | null;
  siteId: string | null;
  payload: { [key: string]: unknown };
  attachments: EmailAttachmentMeta[];
  /** Stable idempotency key: the same email never raises two papers. */
  dedupeKey: string;
}

const MAX_RAW_BYTES = 1_000_000;

function unfoldHeaders(raw: string): { headers: Map<string, string>; body: string } {
  const splitAt = raw.search(/\r?\n\r?\n/);
  const head = splitAt === -1 ? raw : raw.slice(0, splitAt);
  const body = splitAt === -1 ? '' : raw.slice(splitAt).replace(/^\r?\n\r?\n/, '');
  const headers = new Map<string, string>();
  for (const line of head.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const name = line.slice(0, colon).trim().toLowerCase();
    if (!headers.has(name)) headers.set(name, line.slice(colon + 1).trim());
  }
  return { headers, body };
}

const addressOf = (value: string | undefined): string | null => {
  if (!value) return null;
  const angled = /<([^<>\s]+@[^<>\s]+)>/.exec(value);
  const bare = /([^\s<>]+@[^\s<>]+)/.exec(value);
  const found = angled?.[1] ?? bare?.[1];
  return found ? found.toLowerCase() : null;
};

function attachmentMetas(raw: string): EmailAttachmentMeta[] {
  const metas: EmailAttachmentMeta[] = [];
  for (const match of raw.matchAll(/content-disposition:\s*attachment[^\r\n]*/gi)) {
    const filename = /filename\*?=(?:"([^"]+)"|([^;\r\n]+))/i.exec(match[0]);
    const name = (filename?.[1] ?? filename?.[2] ?? 'attachment').trim().slice(0, 200);
    metas.push({ filename: name || 'attachment', contentType: 'application/octet-stream' });
  }
  for (const match of raw.matchAll(/content-type:\s*([\w.+-]+\/[\w.+-]+)[^\r\n]*?name=(?:"([^"]+)"|([^;\r\n]+))/gi)) {
    const name = (match[2] ?? match[3] ?? '').trim().slice(0, 200);
    if (name && !metas.some((m) => m.filename === name)) metas.push({ filename: name, contentType: match[1]!.toLowerCase() });
  }
  return metas.slice(0, 20);
}

export function parseEmailPaper(raw: string): ParsedEmailPaper {
  if (Buffer.byteLength(raw, 'utf8') > MAX_RAW_BYTES) throw new Error('Email is too large to turn into a paper');
  const { headers, body } = unfoldHeaders(raw);
  const subject = (headers.get('subject') ?? '').slice(0, 300);
  const typeMatch = /^\s*\[([A-Za-z0-9_-]{1,32})\]\s*/.exec(subject);
  const payload: { [key: string]: unknown } = { source: 'email' };
  let amount: string | null = null;
  let currency: string | null = null;
  let siteId: string | null = null;
  let summary = subject.replace(typeMatch?.[0] ?? '', '').trim();
  for (const line of body.split(/\r?\n/).slice(0, 200)) {
    const field = /^\s*([A-Za-z][A-Za-z0-9 _-]{0,40})\s*:\s*(.+?)\s*$/.exec(line);
    if (!field) continue;
    const key = field[1]!.trim().toLowerCase().replace(/[\s-]+/g, '_');
    const value = field[2]!.slice(0, 500);
    if (key === 'amount' && /^\d+(\.\d{1,2})?$/.test(value)) amount = value;
    else if (key === 'currency' && /^[A-Za-z]{3}$/.test(value)) currency = value.toUpperCase();
    else if (key === 'site' && /^[0-9a-f-]{36}$/i.test(value)) siteId = value;
    else if (key === 'summary') summary = value.slice(0, 300);
    else if (!(key in payload)) payload[key] = value;
  }
  const messageId = headers.get('message-id')?.replace(/[<>]/g, '').trim().slice(0, 200) || null;
  const from = addressOf(headers.get('from'));
  const dedupeSeed = messageId ?? `${from ?? ''}|${subject}|${body.slice(0, 500)}`;
  const attachments = attachmentMetas(raw);
  payload.email = { messageId, from, subject, attachments };
  return {
    messageId,
    from,
    subject,
    typeCode: typeMatch?.[1]?.toUpperCase() ?? null,
    summary: summary || 'Paper from email',
    amount,
    currency,
    siteId,
    payload,
    attachments,
    dedupeKey: `email-paper:${createHash('sha256').update(dedupeSeed).digest('hex')}`,
  };
}
