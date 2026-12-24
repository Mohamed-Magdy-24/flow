import { safeDownloadStem } from '../download-headers.js';
import { can } from '../../../domain/capabilities.js';
import { statusWords } from '../../../domain/document-statuses.js';
import { checkFilterRanges, documentFilterShape } from '../../../domain/document-filters.js';
import { forbidden, invalid } from '../../../shared/errors.js';
import { isValidIdempotencyKey } from '../../../domain/idempotency.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { activeSite, authenticate } from '../auth-hooks.js';
import { pageParams, parse } from '../validation.js';
import { htmlToPdf, renderVoucherHtml } from '../../../infrastructure/pdf/voucher-pdf.js';
import { RATE_LIMIT_WINDOW } from '../../../shared/constants.js';

const idParam = z.object({ id: z.string().uuid() });
const amount = z.string().regex(/^\d{1,16}(\.\d{1,2})?$/);
const currency = z.string().regex(/^[A-Z]{3}$/);
const content = {
  summary: z.string().min(3).max(300),
  amount: amount.nullish(),
  currency: currency.nullish(),
  payload: z.record(z.string(), z.unknown()),
};
const createBody = z.object({ typeCode: z.string().min(1).max(10), siteId: z.string().uuid(), onBehalfOfId: z.string().uuid().optional(), ...content }).strict();
const forwardBody = z.object({ userId: z.string().uuid() }).strict();
const reassignBody = z.object({ version: z.number().int().positive(), userId: z.string().uuid() }).strict();
const bulkBody = z.object({ items: z.array(z.object({ id: z.string().uuid(), version: z.number().int().positive() }).strict()).min(1).max(50) }).strict();
const glassBody = z.object({ reason: z.string().min(10).max(1000) }).strict();
const updateBody = z.object({ version: z.number().int().positive(), ...content }).strict();
const versionBody = z.object({ version: z.number().int().positive() }).strict();
/** The approver's signature, drawn in the browser or uploaded, as base64 image data. */
const signatureBody = z.object({ mime: z.enum(['image/png', 'image/jpeg']), data: z.string().min(1).max(1_000_000) }).strict();
const approveBody = z.object({ version: z.number().int().positive(), signature: signatureBody.optional() }).strict();
const returnBody = z
  .object({
    version: z.number().int().positive(),
    comment: z.string().max(5000),
    /** Where it goes: the stage's own target by default, or the accounts admin on purpose. */
    to: z.enum(['creator', 'accounts_admin']).optional(),
  })
  .strict();
const relayBody = z.object({ version: z.number().int().positive(), note: z.string().max(2000).optional() }).strict();
const payBody = z.object({ version: z.number().int().positive(), reference: z.string().min(2).max(120), note: z.string().max(2000).optional() }).strict();
const cancelBody = z.object({ version: z.number().int().positive(), reason: z.string().max(5000) }).strict();
// The list speaks the saved-filter vocabulary exactly, plus its own paging words. Strict, so a
// misspelled filter is refused instead of silently returning the unfiltered list.
const listQuery = z
  .object({
    ...documentFilterShape,
    scope: z.enum(['mine', 'visible']).optional(),
    page: z.string().max(20).optional(),
    page_size: z.string().max(20).optional(),
    export: z.string().max(2).optional(),
  })
  .strict()
  .superRefine(checkFilterRanges);

export function documentRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/document-types', guard, async (req) => ({ items: await s.documentReads.listTypes(requirePrincipal(req)) }));

  app.get('/documents', guard, async (req) => {
    const q = parse(listQuery, req.query);
    if ((req.query as Record<string, unknown>).export === '1' && !can(requirePrincipal(req), 'reports.export', activeSite(req) ?? undefined)) throw forbidden('Exporting is not allowed for your account');
    const page = pageParams(s.config, req.query as Record<string, unknown>);
    const res = await s.documentReads.list(
      requirePrincipal(req),
      { status: q.status, typeCode: q.type, q: q.q, activeSiteId: activeSite(req), sort: q.sort, createdFrom: q.createdFrom, createdTo: q.createdTo, amountMin: q.amountMin, amountMax: q.amountMax, currency: q.currency, creatorId: q.creatorId, handlerId: q.handlerId, siteId: q.siteId },
      page,
      q.scope !== 'visible',
    );
    return { items: res.items, total: res.total, totalCapped: res.totalCapped, page: page.page, pageSize: page.pageSize };
  });

  app.get('/inbox', guard, async (req) => {
    const page = pageParams(s.config, req.query as Record<string, unknown>);
    const res = await s.documentReads.inbox(requirePrincipal(req), activeSite(req), page);
    return { items: res.items, total: res.total, totalCapped: res.totalCapped, page: page.page, pageSize: page.pageSize };
  });

  // Creating a paper honours Idempotency-Key: the web and mobile forms send
  // one key per intended paper, so a double-submit or a retry after a lost
  // answer replays the first 201 instead of raising a duplicate draft. The
  // replay is marked, so a client (or a log) can tell it from a fresh create.
  app.post('/documents', guard, async (req, reply) => {
    const body = parse(createBody, req.body);
    const rawKey = req.headers['idempotency-key'];
    if (rawKey === undefined) {
      return reply.status(201).send(await s.documentLifecycle.createDraft(requirePrincipal(req), body));
    }
    if (typeof rawKey !== 'string' || !isValidIdempotencyKey(rawKey)) {
      throw invalid('The Idempotency-Key header must be 1-255 printable characters with no spaces', { idempotencyKey: 'invalid' });
    }
    const result = await s.documentLifecycle.createDraftIdempotent(requirePrincipal(req), body, {
      key: rawKey,
      method: 'POST',
      path: '/documents',
    });
    if (result.replayed) reply.header('idempotency-replayed', 'true');
    return reply.status(201).send(result.document);
  });

  // Approving several papers at once answers per paper. When not one of them was decided the call is a
  // refusal, not a success: a caller must never read "200" while nothing moved.
  app.post('/documents/bulk-approve', guard, async (req, reply) => {
    const results = await s.documentLifecycle.bulkApprove(requirePrincipal(req), parse(bulkBody, req.body).items);
    const refused = results.filter((r) => !r.ok);
    if (results.length > 0 && refused.length === results.length) {
      const first = refused[0]!;
      return reply.status(first.code === 'conflict' ? 409 : 422).send({
        error: {
          code: first.code === 'conflict' ? 'conflict' : 'validation_failed',
          message: first.message ?? 'Nothing was approved',
          fields: first.reason ? { step: first.reason } : undefined,
        },
        results,
      });
    }
    return { results };
  });

  app.post('/documents/:id/forward', guard, async (req, reply) => {
    await s.documentActions.forward(requirePrincipal(req), parse(idParam, req.params).id, parse(forwardBody, req.body).userId);
    return reply.status(204).send();
  });

  app.post('/documents/:id/reassign', guard, async (req, reply) => {
    const b = parse(reassignBody, req.body);
    await s.documentActions.reassign(requirePrincipal(req), parse(idParam, req.params).id, b.version, b.userId);
    return reply.status(204).send();
  });

  app.post('/documents/:id/break-glass', { ...guard, config: { rateLimit: { max: 10, timeWindow: RATE_LIMIT_WINDOW } } }, async (req) => s.documentReads.breakGlass(requirePrincipal(req), parse(idParam, req.params).id, parse(glassBody, req.body).reason));

  app.delete('/documents/:id', guard, async (req, reply) => {
    const { version } = parse(z.object({ version: z.coerce.number().int().positive() }), req.query);
    await s.documentLifecycle.deleteDraft(requirePrincipal(req), parse(idParam, req.params).id, version);
    return reply.status(204).send();
  });

  app.get('/documents/:id', guard, async (req) => {
    const p = requirePrincipal(req);
    const id = parse(idParam, req.params).id;
    const detail = await s.documentReads.detail(p, id);
    // Opening the paper leaves a receipt for the GM, the CFO and the finance team.
    await s.receipts.recordOpen(p, id);
    return detail;
  });

  app.get('/documents/:id/opens', guard, async (req) => s.receipts.list(requirePrincipal(req), parse(idParam, req.params).id));

  // The paper's place in the tree: the papers it came from and the papers it produced, each with its
  // state, so a child always shows why it is or is not moving.
  app.get('/documents/:id/links', guard, async (req) => s.documentLinks.tree(requirePrincipal(req), parse(idParam, req.params).id));

  app.patch('/documents/:id', guard, async (req, reply) => {
    const b = parse(updateBody, req.body);
    await s.documentLifecycle.updateDraft(requirePrincipal(req), parse(idParam, req.params).id, b.version, b);
    return reply.status(204).send();
  });

  // Every paper action honours Idempotency-Key the way creation does: the
  // phone sends one key per intended action, so a double tap or a retry after
  // a timeout replays the first 204 (marked) instead of meeting the version
  // conflict the first attempt left behind. Without a key the action runs
  // exactly as before, guarded by the row lock and the version.
  const action = <S extends z.ZodTypeAny>(
    name: string,
    run: (principal: ReturnType<typeof requirePrincipal>, id: string, body: z.output<S>, idem: { key: string; method: string; path: string } | null) => Promise<boolean>,
    schema: S,
  ) =>
    app.post(`/documents/:id/${name}`, guard, async (req, reply) => {
      const id = parse(idParam, req.params).id;
      const rawKey = req.headers['idempotency-key'];
      if (rawKey !== undefined && (typeof rawKey !== 'string' || !isValidIdempotencyKey(rawKey))) {
        throw invalid('The Idempotency-Key header must be 1-255 printable characters with no spaces', { idempotencyKey: 'invalid' });
      }
      const idem = rawKey === undefined ? null : { key: rawKey, method: 'POST', path: `/documents/${id}/${name}` };
      const replayed = await run(requirePrincipal(req), id, parse(schema, req.body), idem);
      if (replayed) reply.header('idempotency-replayed', 'true');
      return reply.status(204).send();
    });

  action('submit', (p, id, b, idem) => s.documentLifecycle.submit(p, id, b.version, idem), versionBody);
  action('receive', (p, id, b, idem) => s.documentLifecycle.receive(p, id, b.version, idem), versionBody);
  action('approve', (p, id, b, idem) => s.documentLifecycle.approve(p, id, b.version, b.signature ?? null, undefined, idem), approveBody);
  action('return', (p, id, b, idem) => s.documentLifecycle.returnDocument(p, id, b.version, b.comment, b.to, undefined, idem), returnBody);
  action('relay', (p, id, b, idem) => s.documentActions.relay(p, id, b.version, b.note, idem), relayBody);
  action('purchase', (p, id, b, idem) => s.documentActions.purchase(p, id, b.version, b.note, idem), relayBody);
  action('pay', (p, id, b, idem) => s.documentActions.pay(p, id, b.version, b.reference, b.note, idem), payBody);
  action('cancel', (p, id, b, idem) => s.documentActions.cancel(p, id, b.version, b.reason, idem), cancelBody);

  // Sending a paper through a connection. Only a person who has one is offered the control (the detail
  // carries the list), and the call it makes records whose connection carried it.
  app.post('/documents/:id/integrations/:integrationId/send', guard, async (req, reply) => {
    const p = requirePrincipal(req);
    const params = parse(z.object({ id: z.string().uuid(), integrationId: z.string().uuid() }), req.params);
    const detail = (await s.documentReads.detail(p, params.id)) as unknown as {
      number?: string | null; docTypeId?: string; status?: string | null; siteId?: string;
      amount?: string | null; currency?: string | null; summary?: string;
    };
    const result = await s.integrations.send(p, params.integrationId, {
      id: params.id,
      number: detail.number ?? null,
      typeId: detail.docTypeId ?? null,
      status: detail.status ?? null,
      siteId: detail.siteId ?? null,
      amount: detail.amount ?? null,
      currency: detail.currency ?? null,
      summary: detail.summary ?? null,
    });
    return reply.status(202).send(result);
  });

  app.get('/documents/:id/signatures/:stepNo', guard, async (req, reply) => {
    const { id, stepNo } = parse(z.object({ id: z.string().uuid(), stepNo: z.coerce.number().int().positive() }), req.params);
    const { revision } = parse(z.object({ revision: z.coerce.number().int().positive().optional() }), req.query ?? {});
    const image = await s.documentReads.signatureImage(requirePrincipal(req), id, stepNo, revision ?? null);
    return reply.header('cache-control', 'private, max-age=300').header('x-content-type-options', 'nosniff').type(image.mime).send(image.bytes);
  });

  app.get('/documents/:id/pdf', guard, async (req, reply) => {
    const { id } = parse(z.object({ id: z.string().uuid() }), req.params);
    const { lang } = parse(z.object({ lang: z.enum(['en', 'ar']).default('en') }), req.query ?? {});
    const { detail, typeNameEn, typeNameAr, signatures, fields, signaturePlacements } = await s.documentReads.voucher(requirePrincipal(req), id);
    // The sheet prints the status in its own language, never the bare code. The fallback is the domain's
    // own list - the same words the printed sheet falls back to - so one paper cannot be described two
    // ways by its two artifacts.
    const statusEntry = detail.currentStatus;
    const statusName = (lang === 'ar' ? statusEntry?.nameAr ?? statusEntry?.nameEn : statusEntry?.nameEn ?? statusEntry?.nameAr) ?? statusWords(detail.status, lang);
    const roleRows = await s.pool.query<{ code: string; name_en: string; name_ar: string }>('SELECT code, name_en, name_ar FROM roles');
    const roleNames = Object.fromEntries(roleRows.rows.map((r) => [r.code, { en: r.name_en, ar: r.name_ar }]));
    const link = `${s.config.webUrl}/documents/${id}`;
    const html = renderVoucherHtml(
      {
        number: detail.number,
        id: detail.id,
        typeCode: detail.typeCode,
        typeName: lang === 'ar' ? typeNameAr : typeNameEn,
        siteCode: detail.siteCode,
        status: detail.status,
        statusName,
        summary: detail.summary,
        // Absent when the account may not see the amount: the sheet prints nothing rather than a blank.
        amount: detail.amount ?? null,
        currency: detail.currency,
        creatorName: detail.creatorName,
        revision: detail.revision,
        payload: detail.payload,
        fields,
        payment: detail.payment,
        steps: detail.steps as { step_no: number; revision: number; decision: string | null; assignee_name: string | null; decided_at: string | null; signed: boolean }[],
        workflowSteps: detail.workflowSteps,
        roleNames,
        signatures,
        signaturePlacements,
      },
      lang,
      link,
    );
    const pdf = await htmlToPdf(html, s.config.chromePath, { noSandbox: s.config.chromeNoSandbox });
    return reply
      .header('content-disposition', `attachment; filename="${safeDownloadStem(detail.number ?? id)}.pdf"`)
      .type('application/pdf')
      .send(pdf);
  });
  action('withdraw', (p, id, b, idem) => s.documentLifecycle.withdraw(p, id, b.version, idem), versionBody);
}
