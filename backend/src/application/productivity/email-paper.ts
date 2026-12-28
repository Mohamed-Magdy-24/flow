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

/** One attachment with its decoded bytes, ready for the attachment store. */
export interface EmailAttachmentFile extends EmailAttachmentMeta {
  data: Buffer;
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
  /** Decoded attachment files (bounded); `attachments` stays metadata-only for the payload. */
  attachmentFiles: EmailAttachmentFile[];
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


const MAX_ATTACHMENT_FILES = 10;
const MAX_ATTACHMENT_BYTES = 750_000;

function decodeQuotedPrintable(text: string): Buffer {
  const bytes: number[] = [];
  const clean = text.replace(/=\r?\n/g, '');
  for (let i = 0; i < clean.length; i += 1) {
    if (clean[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(clean.slice(i + 1, i + 3))) {
      bytes.push(parseInt(clean.slice(i + 1, i + 3), 16));
      i += 2;
    } else bytes.push(clean.charCodeAt(i) & 0xff);
  }
  return Buffer.from(bytes);
}

/** RFC 2047 encoded-word filenames (=?utf-8?B?...?=), best-effort. */
function decodeFilename(name: string): string {
  return name.replace(/=\?[^?]+\?([bBqQ])\?([^?]*)\?=/g, (_m, enc: string, text: string) =>
    enc.toLowerCase() === 'b'
      ? Buffer.from(text, 'base64').toString('utf8')
      : decodeQuotedPrintable(text.replace(/_/g, ' ')).toString('utf8'));
}

/**
 * Decodes the attachment parts of a multipart message. Only parts that name a
 * file (Content-Disposition: attachment, or a Content-Type name) count; the
 * body text part never becomes a file. Bounded in count and total bytes, and
 * the upload policy still judges every file before it is stored.
 */
export function emailAttachmentFiles(raw: string): EmailAttachmentFile[] {
  const files: EmailAttachmentFile[] = [];
  let total = 0;
  const boundaries = [...raw.matchAll(/boundary="?([^";\r\n]+)"?/gi)].map((m) => m[1]!.trim());
  const parts = boundaries.length
    ? boundaries.flatMap((b) => raw.split(`--${b}`))
    : [raw];
  for (const part of parts) {
    if (files.length >= MAX_ATTACHMENT_FILES) break;
    const { headers, body } = unfoldHeaders(part.replace(/^--/, ''));
    const disposition = headers.get('content-disposition') ?? '';
    const contentType = headers.get('content-type') ?? '';
    const named = /filename\*?=(?:"([^"]+)"|([^;\r\n]+))/i.exec(disposition)
      ?? /\bname=(?:"([^"]+)"|([^;\r\n]+))/i.exec(contentType);
    if (!named && !/^\s*attachment/i.test(disposition)) continue;
    const filename = decodeFilename((named?.[1] ?? named?.[2] ?? 'attachment').trim()).slice(0, 200) || 'attachment';
    const type = (/^\s*([\w.+-]+\/[\w.+-]+)/.exec(contentType)?.[1] ?? 'application/octet-stream').toLowerCase();
    const encoding = (headers.get('content-transfer-encoding') ?? '').trim().toLowerCase();
    const text = body.replace(/\r?\n--[^\r\n]*\s*$/, '').trim();
    let data: Buffer;
    if (encoding === 'base64') data = Buffer.from(text.replace(/[^A-Za-z0-9+/=]/g, ''), 'base64');
    else if (encoding === 'quoted-printable') data = decodeQuotedPrintable(text);
    else data = Buffer.from(text, 'utf8');
    if (data.length === 0 || total + data.length > MAX_ATTACHMENT_BYTES) continue;
    total += data.length;
    if (!files.some((f) => f.filename === filename && f.data.length === data.length)) {
      files.push({ filename, contentType: type, data });
    }
  }
  return files;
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
  // Field lines live in the message text, never inside an attachment part.
  const textBody = body
    .split(/^--[^\r\n]+$/m)
    .filter((part, index) => index === 0 || !/content-disposition:\s*attachment/i.test(part))
    .join('\n');
  for (const line of textBody.split(/\r?\n/).slice(0, 200)) {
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
  const attachmentFiles = emailAttachmentFiles(raw);
  const attachments = attachmentFiles.length
    ? attachmentFiles.map(({ filename, contentType }) => ({ filename, contentType }))
    : attachmentMetas(raw);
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
    attachmentFiles,
    dedupeKey: `email-paper:${createHash('sha256').update(dedupeSeed).digest('hex')}`,
  };
}
