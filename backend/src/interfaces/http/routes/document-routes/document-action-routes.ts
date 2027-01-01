import { can } from '../../../../domain/capabilities.js';
import { forbiddenBecause, invalid } from '../../../../shared/errors.js';
import { isValidIdempotencyKey } from '../../../../domain/idempotency.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../context.js';
import { requirePrincipal } from '../../context.js';
import { activeSite, authenticate } from '../../auth-hooks.js';
import { pageParams, parse } from '../../validation.js';
import { RATE_LIMIT_WINDOW } from '../../../../shared/constants.js';
import { listQuery, createBody, bulkBody, idParam, forwardBody, reassignBody, glassBody, updateBody, versionBody, approveBody, returnBody, relayBody, payBody, cancelBody } from './document-route-inputs.js';

export function registerDocumentActionRoutes(app: FastifyInstance, s: Services) {
const guard = { preHandler: authenticate(s) };
app.get('/document-types', guard, async (req) => ({ items: await s.documentReads.listTypes(requirePrincipal(req)) }));
app.get('/documents', guard, async (req) => {
    const q = parse(listQuery, req.query);
    if ((req.query as {[key: string]: unknown}).export === '1' && !can(requirePrincipal(req), 'reports.export', activeSite(req) ?? undefined)) throw forbiddenBecause('cannot_export', 'Exporting is not allowed for your account');
    const page = pageParams(s.config, req.query as {[key: string]: unknown});
    const res = await s.documentReads.list(
      requirePrincipal(req),
      { status: q.status, typeCode: q.type, q: q.q, activeSiteId: activeSite(req), sort: q.sort, createdFrom: q.createdFrom, createdTo: q.createdTo, amountMin: q.amountMin, amountMax: q.amountMax, currency: q.currency, creatorId: q.creatorId, handlerId: q.handlerId, siteId: q.siteId },
      page,
      q.scope !== 'visible',
    );
    return { items: res.items, total: res.total, totalCapped: res.totalCapped, page: page.page, pageSize: page.pageSize };
  });
app.get('/inbox', guard, async (req) => {
    const page = pageParams(s.config, req.query as {[key: string]: unknown});
    const res = await s.documentReads.inbox(requirePrincipal(req), activeSite(req), page);
    return { items: res.items, total: res.total, totalCapped: res.totalCapped, page: page.page, pageSize: page.pageSize };
  });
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
app.get('/documents/:id/links', guard, async (req) => s.documentLinks.tree(requirePrincipal(req), parse(idParam, req.params).id));
app.patch('/documents/:id', guard, async (req, reply) => {
    const b = parse(updateBody, req.body);
    await s.documentLifecycle.updateDraft(requirePrincipal(req), parse(idParam, req.params).id, b.version, b);
    return reply.status(204).send();
  });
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
return { guard, action };
}
