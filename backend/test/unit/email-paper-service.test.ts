import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import type { Principal } from '../../src/domain/authorization.js';
import { invalid } from '../../src/shared/errors.js';
import { rulesForRoles } from './support/rules.js';
import {
  EmailPaperError, EmailPaperService, senderAuthPasses, type EmailPaperDeps,
} from '../../src/application/productivity/email-paper-service.js';

const SITE = '11111111-1111-1111-1111-111111111111';
const principal: Principal = {
  id: 'u1', roles: [], siteIds: ['s1'], departmentId: null, managedDepartmentIds: [], rules: rulesForRoles([]),
};

function raw(opts: { from?: string; subject?: string; body?: string; headers?: string[] } = {}): string {
  const head = [
    opts.from === undefined ? 'From: Me <me@example.com>' : `From: ${opts.from}`,
    'To: papers@example.com',
    'Message-ID: <m1@example.com>',
    `Subject: ${opts.subject ?? '[CDV] Office supplies'}`,
    ...(opts.headers ?? []),
  ].join('\n');
  return `${head}\n\n${opts.body ?? `site: ${SITE}\namount: 1250.50\ncurrency: egp\nsummary: Pens`}\n`;
}

interface DraftInput {
  typeCode: string; siteId: string; summary: string;
  amount: string | null; currency: string | null; payload: { [key: string]: unknown };
}
interface DraftIdem { key: string; method: string; path: string }
interface UploadFile { fileName: string; mimeType: string; data: Readable }
interface AttachmentRow { id: string; fileName: string; byteSize: number }

function deps(over: Partial<EmailPaperDeps> & { query?: (sql: string, params?: unknown[]) => { rows: unknown[] } } = {}) {
  const calls: { sql: string; params?: unknown[] }[] = [];
  const base = {
    pool: {
      query: async (sql: string, params?: unknown[]): Promise<{ rows: never[] }> => {
        calls.push({ sql, params });
        if (over.query) return over.query(sql, params) as { rows: never[] };
        if (/FROM users WHERE id = \$1/.test(sql)) return { rows: [{ email: 'me@example.com' }] as never[] };
        if (/SELECT id FROM users WHERE lower\(email\)/.test(sql)) return { rows: [{ id: 'u1' }] as never[] };
        if (/FROM document_types WHERE code/.test(sql)) {
          return { rows: [{ form_schema: { fields: [{ key: 'paymentMethod' }] } }] as never[] };
        }
        return { rows: [] };
      },
    },
    users: { loadPrincipal: vi.fn(async (_db: unknown, _id: string): Promise<Principal | null> => principal) },
    documentLifecycle: {
      createDraftIdempotent: vi.fn(async (_p: Principal, _input: DraftInput, _idem: DraftIdem) => ({
        document: { id: 'd1' }, replayed: false,
      })),
    },
    attachments: {
      list: vi.fn(async (_p: Principal, _documentId: string): Promise<AttachmentRow[]> => []),
      upload: vi.fn(async (_p: Principal, _documentId: string, file: UploadFile) => ({ id: `a-${file.fileName}` })),
    },
  };
  return { deps: { ...base, ...over } as unknown as EmailPaperDeps, calls, base };
}

describe('proving the sender of a paper from the mailbox', () => {
  const withAuth = (...results: string[]) => raw({ headers: [`Authentication-Results: ${results.join('; ')}`] });

  it('accepts a DMARC pass stamped by the receiving server', () => {
    expect(senderAuthPasses(withAuth('mx.example.com; spf=pass; dmarc=pass header.from=example.com'), 'me@example.com')).toBe(true);
  });

  it('accepts a DKIM pass whose signing domain is the From domain', () => {
    expect(senderAuthPasses(withAuth('mx.example.com; dkim=pass header.d=example.com header.s=sel'), 'me@example.com')).toBe(true);
    expect(senderAuthPasses(withAuth('mx.example.com; dkim=pass header.i=@Example.com'), 'me@example.com')).toBe(true);
  });

  it('refuses a DKIM pass signed by another domain, and a message with no result header', () => {
    expect(senderAuthPasses(withAuth('mx.example.com; dkim=pass header.d=elsewhere.example'), 'me@example.com')).toBe(false);
    expect(senderAuthPasses(withAuth('mx.example.com; spf=pass'), 'me@example.com')).toBe(false);
    expect(senderAuthPasses(raw(), 'me@example.com')).toBe(false);
    expect(senderAuthPasses(withAuth('mx.example.com; dmarc=pass'), 'no-at-sign')).toBe(false);
  });

  it('reads a folded result header and only the topmost one', () => {
    const folded = raw({ headers: ['Authentication-Results: mx.example.com;\n\tdkim=pass header.d=example.com'] });
    expect(senderAuthPasses(folded, 'me@example.com')).toBe(true);
    const two = raw({ headers: ['Authentication-Results: mx.example.com; spf=pass', 'Authentication-Results: mx.example.com; dmarc=pass'] });
    expect(senderAuthPasses(two, 'me@example.com')).toBe(false);
  });
});

describe('the paste entrance', () => {
  it('takes a paper from the signed-in account itself', async () => {
    const { deps: d, base } = deps();
    const result = await new EmailPaperService(d).ingestAs(principal, raw({ body: `site: ${SITE}\namount: 1250.50\ncurrency: egp\npayment method: bank` }));
    expect(result.replayed).toBe(false);
    expect(base.documentLifecycle.createDraftIdempotent).toHaveBeenCalledTimes(1);
    const [, input, idem] = base.documentLifecycle.createDraftIdempotent.mock.calls[0]!;
    expect(input).toMatchObject({ typeCode: 'CDV', siteId: SITE, amount: '1250.50', currency: 'EGP' });
    // Only the fields the paper type declares reach the payload, under the form's own key.
    expect(input.payload).toEqual({ paymentMethod: 'bank' });
    expect(idem).toMatchObject({ method: 'POST', path: 'email-paper' });
  });

  it('refuses an email whose sender is not the signed-in account', async () => {
    const { deps: d } = deps();
    const err = await new EmailPaperService(d).ingestAs(principal, raw({ from: 'Other <other@example.com>' }))
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(EmailPaperError);
    expect((err as EmailPaperError).category).toBe('sender_mismatch');
  });

  it('refuses an email it cannot read, and one with no type or no location', async () => {
    const { deps: d } = deps();
    const service = new EmailPaperService(d);
    const unreadable = await service.ingestAs(principal, 'x'.repeat(1_000_001)).catch((e: unknown) => e);
    expect((unreadable as EmailPaperError).category).toBe('unreadable');
    const noType = await service.ingestAs(principal, raw({ subject: 'Office supplies' })).catch((e: unknown) => e);
    expect((noType as EmailPaperError).category).toBe('missing_type');
    const noSite = await service.ingestAs(principal, raw({ body: 'amount: 10' })).catch((e: unknown) => e);
    expect((noSite as EmailPaperError).category).toBe('missing_site');
  });

  it('reports a lifecycle refusal as a refused paper', async () => {
    const { deps: d, base } = deps();
    base.documentLifecycle.createDraftIdempotent.mockRejectedValueOnce(invalid('Budget exceeded'));
    const err = await new EmailPaperService(d).ingestAs(principal, raw()).catch((e: unknown) => e);
    expect((err as EmailPaperError).category).toBe('refused');
  });
});

describe('the mailbox entrance', () => {
  it('refuses a message with no sender, an unverified sender, and a sender with no account', async () => {
    const service = (d: EmailPaperDeps) => new EmailPaperService(d);
    const noFrom = await service(deps().deps)
      .ingestFromMailbox('Subject: [CDV] x\n\nsite: ' + SITE, { defaultTypeCode: null, defaultSiteId: null, requireSenderAuth: false })
      .catch((e: unknown) => e);
    expect((noFrom as EmailPaperError).category).toBe('sender_unknown');

    const unverified = await service(deps().deps)
      .ingestFromMailbox(raw(), { defaultTypeCode: null, defaultSiteId: null, requireSenderAuth: true })
      .catch((e: unknown) => e);
    expect((unverified as EmailPaperError).category).toBe('sender_unverified');

    const unknownAccount = await service(deps({ query: (sql) => (/SELECT id FROM users/.test(sql) ? { rows: [] } : { rows: [{ email: 'me@example.com' }] }) }).deps)
      .ingestFromMailbox(raw(), { defaultTypeCode: null, defaultSiteId: null, requireSenderAuth: false })
      .catch((e: unknown) => e);
    expect((unknownAccount as EmailPaperError).category).toBe('sender_unknown');
  });

  it('lets the operator defaults fill a gap but never override the message', async () => {
    const { deps: d, base } = deps();
    const result = await new EmailPaperService(d).ingestFromMailbox(
      raw({ subject: 'Office supplies', body: 'summary: from the mail' }),
      { defaultTypeCode: 'cdv', defaultSiteId: SITE, requireSenderAuth: false },
    );
    expect(result.replayed).toBe(false);
    expect(base.documentLifecycle.createDraftIdempotent.mock.calls[0]![1]).toMatchObject({ typeCode: 'CDV', siteId: SITE });
  });
});

describe('attachments on an emailed paper', () => {
  const withAttachment = (content = 'aGVsbG8=') => raw({
    headers: ['Content-Type: multipart/mixed; boundary="b1"'],
    body: `site: ${SITE}\n--b1\nContent-Type: text/plain\n\nbody text\n--b1\nContent-Type: application/pdf; name="scan.pdf"\nContent-Disposition: attachment; filename="scan.pdf"\nContent-Transfer-Encoding: base64\n\n${content}\n--b1--\n`,
  });

  it('stores a new file and reports it', async () => {
    const { deps: d, base } = deps();
    const result = await new EmailPaperService(d).ingestAs(principal, withAttachment());
    expect(result.attachments).toEqual([{ filename: 'scan.pdf', contentType: 'application/pdf', stored: true, attachmentId: 'a-scan.pdf' }]);
    const [, , file] = base.attachments.upload.mock.calls[0]!;
    expect(file.data).toBeInstanceOf(Readable);
  });

  it('does not store the same file twice on a replay', async () => {
    const { deps: d, base } = deps();
    base.attachments.list.mockResolvedValueOnce([{ id: 'old', fileName: 'scan.pdf', byteSize: 5 }]);
    const result = await new EmailPaperService(d).ingestAs(principal, withAttachment());
    expect(result.attachments[0]).toMatchObject({ stored: true, attachmentId: 'old' });
    expect(base.attachments.upload).not.toHaveBeenCalled();
  });

  it('reports a refused upload and a part with no content instead of failing the paper', async () => {
    const { deps: d, base } = deps();
    base.attachments.list.mockRejectedValueOnce(new Error('store down'));
    base.attachments.upload.mockRejectedValueOnce(new Error('policy refused'));
    const refused = await new EmailPaperService(d).ingestAs(principal, withAttachment());
    expect(refused.attachments[0]).toMatchObject({ stored: false, reason: 'refused' });

    const empty = await new EmailPaperService(deps().deps).ingestAs(principal, withAttachment(''));
    expect(empty.attachments[0]).toMatchObject({ filename: 'scan.pdf', stored: false, reason: 'no_file_content' });
  });
});
