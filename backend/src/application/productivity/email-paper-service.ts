import { Readable } from 'node:stream';
import type pg from 'pg';
import type { Principal } from '../../domain/authorization.js';
import { AppError, forbidden, invalid } from '../../shared/errors.js';
import { parseEmailPaper, type ParsedEmailPaper } from './email-paper.js';
import { emailPayloadForForm } from './email-payload.js';

/**
 * The one email-to-paper pipeline, shared by the paste endpoint and the IMAP
 * poller (#55): parse, prove the sender, create the draft idempotently by
 * Message-ID, store attachment files through the ordinary upload path
 * (policy, capability and audit included). A replay stores only what is not
 * already attached, so retrying the same email is safe.
 *
 * The two entrances prove the sender differently. Paste: the signed-in
 * account must be the From address. Mailbox: anyone can mail a mailbox with
 * a forged From, so the sender must be an active account AND (unless the
 * operator explicitly trusts the relay) the receiving server's topmost
 * Authentication-Results must show DMARC, or DKIM aligned with the From
 * domain, passing. Only the topmost header counts: it is the one the
 * receiving server stamped; anything below it could have been injected by
 * the sender.
 */
export type EmailPaperRefusalCategory =
  | 'unreadable' | 'sender_mismatch' | 'sender_unknown' | 'sender_unverified'
  | 'missing_type' | 'missing_site' | 'refused';

/** An AppError for the HTTP route, with a safe category for the poller status/log. */
export class EmailPaperError extends AppError {
  constructor(readonly category: EmailPaperRefusalCategory, cause: AppError) {
    super(cause.code, cause.message, cause.fields, cause.rule, cause.ruleReason);
    this.name = 'EmailPaperError';
  }
}

export interface EmailPaperAttachmentResult {
  filename: string;
  contentType: string;
  stored: boolean;
  attachmentId?: string;
  reason?: string;
}

export interface EmailPaperResult {
  document: unknown;
  replayed: boolean;
  attachments: EmailPaperAttachmentResult[];
}

interface DraftCreator {
  createDraftIdempotent(
    p: Principal,
    input: { typeCode: string; siteId: string; summary: string; amount: string | null; currency: string | null; payload: { [key: string]: unknown } },
    idem: { key: string; method: string; path: string },
  ): Promise<{ document: unknown; replayed: boolean }>;
}

interface AttachmentStore {
  list(p: Principal, documentId: string): Promise<{ id: string; fileName: string; byteSize: number }[]>;
  upload(p: Principal, documentId: string, file: { fileName: string; mimeType: string; data: Readable }): Promise<{ id: string }>;
}

export interface EmailPaperDeps {
  pool: Pick<pg.Pool, 'query'>;
  users: { loadPrincipal(db: Pick<pg.Pool, 'query'>, userId: string): Promise<Principal | null> };
  documentLifecycle: DraftCreator;
  attachments: AttachmentStore;
}

/** DMARC pass, or DKIM pass aligned with the From domain, in the topmost Authentication-Results. */
export function senderAuthPasses(raw: string, from: string): boolean {
  const head = raw.split(/\r?\n\r?\n/, 1)[0] ?? '';
  const unfolded = head.replace(/\r?\n[ \t]+/g, ' ');
  const line = unfolded.split(/\r?\n/).find((l) => /^authentication-results:/i.test(l));
  if (!line) return false;
  const fromDomain = from.split('@')[1]?.toLowerCase();
  if (!fromDomain) return false;
  for (const segment of line.slice(line.indexOf(':') + 1).split(';')) {
    const part = segment.trim().toLowerCase();
    if (/^dmarc\s*=\s*pass\b/.test(part)) return true;
    if (/^dkim\s*=\s*pass\b/.test(part)) {
      const domain = /header\.d\s*=\s*"?([a-z0-9.-]+)"?/.exec(part)?.[1]
        ?? /header\.i\s*=\s*"?[^@\s]*@([a-z0-9.-]+)"?/.exec(part)?.[1];
      if (domain === fromDomain) return true;
    }
  }
  return false;
}

export class EmailPaperService {
  constructor(private readonly deps: EmailPaperDeps) {}

  private parse(raw: string): ParsedEmailPaper {
    try {
      return parseEmailPaper(raw);
    } catch {
      throw new EmailPaperError('unreadable', invalid('That email could not be read as a paper', { rawEmail: 'unreadable' }));
    }
  }

  /** Paste entrance: the signed-in account must be the sender. */
  async ingestAs(p: Principal, raw: string, opts: { typeCode?: string; siteId?: string } = {}): Promise<EmailPaperResult> {
    const parsed = this.parse(raw);
    const me = await this.deps.pool.query<{ email: string }>('SELECT email FROM users WHERE id = $1', [p.id]);
    if (!parsed.from || parsed.from !== me.rows[0]?.email.toLowerCase()) {
      throw new EmailPaperError('sender_mismatch', forbidden('The email sender must be your own account address'));
    }
    return this.ingestParsed(p, parsed, { typeCode: opts.typeCode ?? parsed.typeCode ?? undefined, siteId: opts.siteId ?? parsed.siteId ?? undefined });
  }

  /** Mailbox entrance: the sender must be an active account, verified as above. */
  async ingestFromMailbox(
    raw: string,
    opts: { defaultTypeCode: string | null; defaultSiteId: string | null; requireSenderAuth: boolean },
  ): Promise<EmailPaperResult> {
    const parsed = this.parse(raw);
    if (!parsed.from) {
      throw new EmailPaperError('sender_unknown', forbidden('The email has no sender address'));
    }
    if (opts.requireSenderAuth && !senderAuthPasses(raw, parsed.from)) {
      throw new EmailPaperError('sender_unverified', forbidden('The email sender could not be verified'));
    }
    const found = await this.deps.pool.query<{ id: string }>(
      'SELECT id FROM users WHERE lower(email) = $1', [parsed.from],
    );
    const principal = found.rows[0] ? await this.deps.users.loadPrincipal(this.deps.pool, found.rows[0].id) : null;
    if (!principal) {
      throw new EmailPaperError('sender_unknown', forbidden('The email sender is not an active account'));
    }
    // The message's own [TYPE] / site: line wins; operator defaults only fill gaps.
    return this.ingestParsed(principal, parsed, {
      typeCode: parsed.typeCode ?? opts.defaultTypeCode ?? undefined,
      siteId: parsed.siteId ?? opts.defaultSiteId ?? undefined,
    });
  }

  private async ingestParsed(
    p: Principal,
    parsed: ParsedEmailPaper,
    opts: { typeCode?: string; siteId?: string },
  ): Promise<EmailPaperResult> {
    const typeCode = (opts.typeCode ?? '').toUpperCase();
    const siteId = opts.siteId;
    if (!typeCode) {
      throw new EmailPaperError('missing_type', invalid('Name the paper type, e.g. subject "[CDV] ..."', { typeCode: 'required' }));
    }
    if (!siteId) {
      throw new EmailPaperError('missing_site', invalid('Name the location for this paper', { siteId: 'required' }));
    }
    const type = await this.deps.pool.query<{ form_schema: { fields?: { key: string }[] } }>(
      'SELECT form_schema FROM document_types WHERE code = $1', [typeCode],
    );
    let result: { document: unknown; replayed: boolean };
    try {
      result = await this.deps.documentLifecycle.createDraftIdempotent(p, {
        typeCode, siteId, summary: parsed.summary, amount: parsed.amount, currency: parsed.currency,
        payload: emailPayloadForForm(parsed.payload, (type.rows[0]?.form_schema.fields ?? []).map((f) => f.key)),
      }, { key: parsed.dedupeKey, method: 'POST', path: '/productivity/email-paper' });
    } catch (err) {
      if (err instanceof AppError) throw new EmailPaperError('refused', err);
      throw err;
    }
    const documentId = (result.document as { id: string }).id;
    const existing = parsed.attachmentFiles.length
      ? await this.deps.attachments.list(p, documentId).catch(() => [])
      : [];
    const attachments: EmailPaperAttachmentResult[] = [];
    for (const file of parsed.attachmentFiles) {
      const already = existing.find((row) => row.fileName === file.filename && Number(row.byteSize) === file.data.length);
      if (already) {
        attachments.push({ filename: file.filename, contentType: file.contentType, stored: true, attachmentId: already.id });
        continue;
      }
      try {
        const row = await this.deps.attachments.upload(p, documentId, {
          fileName: file.filename, mimeType: file.contentType, data: Readable.from(file.data),
        });
        attachments.push({ filename: file.filename, contentType: file.contentType, stored: true, attachmentId: row.id });
      } catch {
        attachments.push({ filename: file.filename, contentType: file.contentType, stored: false, reason: 'refused' });
      }
    }
    for (const meta of parsed.attachments) {
      if (!attachments.some((a) => a.filename === meta.filename)) {
        attachments.push({ ...meta, stored: false, reason: 'no_file_content' });
      }
    }
    return { document: result.document, replayed: result.replayed, attachments };
  }
}
