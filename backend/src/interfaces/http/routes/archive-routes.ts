import { setDownloadHeaders } from '../download-headers.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { pageParams, parse } from '../validation.js';
import { invalid } from '../../../shared/errors.js';

const idParam = z.object({ id: z.string().uuid() });
const BYTES_PER_MB = 1024 * 1024;
const MULTIPART_ALLOWANCE_BYTES = BYTES_PER_MB;

const createBody = z.object({
  siteId: z.string().uuid(),
  typeCode: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(200),
  referenceNo: z.string().trim().max(80).nullish(),
  docDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(2000).nullish(),
});

const policyBody = z.object({ autoArchiveDays: z.number().int().min(0).max(3650) });

const calendarDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const searchQuery = z
  .object({
    q: z.string().trim().max(100).optional(),
    type: z.string().trim().max(40).optional(),
    site_id: z.string().uuid().optional(),
    year: z.coerce.number().int().min(1900).max(2100).optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    day: z.coerce.number().int().min(1).max(31).optional(),
    /** Document-date range and filed-on range, each inclusive. */
    date_from: calendarDay.optional(),
    date_to: calendarDay.optional(),
    created_from: calendarDay.optional(),
    created_to: calendarDay.optional(),
    creator_id: z.string().uuid().optional(),
    mine: z.enum(['0', '1']).optional(),
    has_files: z.enum(['0', '1']).optional(),
    sort: z.enum(['docDate', 'created', 'title']).optional(),
  })
  .refine((v) => !v.date_from || !v.date_to || v.date_from <= v.date_to, { message: 'The first date is after the last date' })
  .refine((v) => !v.created_from || !v.created_to || v.created_from <= v.created_to, { message: 'The first date is after the last date' });

export function archiveRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.post('/archive/items', guard, async (req, reply) => {
    const body = parse(createBody, req.body);
    const row = await s.archive.createItem(requirePrincipal(req), {
      siteId: body.siteId,
      typeCode: body.typeCode,
      title: body.title,
      referenceNo: body.referenceNo ?? null,
      docDate: body.docDate,
      notes: body.notes ?? null,
    });
    return reply.status(201).send(row);
  });

  app.post('/archive/items/:id/files', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const file = await req.file({ limits: { fileSize: s.config.attachmentMaxBytes + 1, files: 1 } });
    if (!file) throw invalid('A file is required');
    const row = await s.archive.addFile(requirePrincipal(req), id, {
      fileName: file.filename,
      mimeType: file.mimetype,
      data: file.file,
    });
    return reply.status(201).send(row);
  });

  app.get('/archive/items', guard, async (req) => {
    const { page: _page, page_size: _pageSize, ...filterQuery } = req.query as Record<string, unknown>;
    const q = parse(searchQuery, filterQuery);
    const page = pageParams(s.config, req.query as Record<string, unknown>);
    const res = await s.archive.search(requirePrincipal(req), {
      q: q.q,
      typeCode: q.type,
      siteId: q.site_id,
      year: q.year,
      month: q.month,
      day: q.day,
      dateFrom: q.date_from,
      dateTo: q.date_to,
      createdFrom: q.created_from,
      createdTo: q.created_to,
      creatorId: q.creator_id,
      mine: q.mine === '1',
      hasFiles: q.has_files === undefined ? undefined : q.has_files === '1',
      sort: q.sort,
      limit: page.limit,
      offset: page.offset,
      totalCap: page.totalCap,
    });
    return { items: res.items, total: res.total, totalCapped: res.totalCapped, page: page.page, pageSize: page.pageSize };
  });

  app.get('/archive/items/:id', guard, async (req) => {
    const { id } = parse(idParam, req.params);
    return s.archive.detail(requirePrincipal(req), id);
  });

  app.post('/archive/import', guard, async (req) => {
    // Refuse obviously oversized uploads before any buffering; the stream limit below stays the real enforcement.
    // The allowance covers multipart fields and boundaries around the zip itself.
    const declared = Number(req.headers['content-length'] ?? 0);
    if (declared > s.config.archiveZipMaxBytes + MULTIPART_ALLOWANCE_BYTES) {
      throw invalid(`The zip exceeds the ${Math.round(s.config.archiveZipMaxBytes / BYTES_PER_MB)} MB limit`);
    }
    // One byte past the limit, so the service can tell an oversized upload from one that fits exactly.
    const file = await req.file({ limits: { fileSize: s.config.archiveZipMaxBytes + 1, files: 1 } });
    if (!file) throw invalid('A zip file is required');
    const field = (name: string): string => {
      const f = file.fields[name] as { value?: unknown } | undefined;
      return typeof f?.value === 'string' ? f.value : '';
    };
    const meta = parse(
      z.object({ siteId: z.string().uuid(), typeCode: z.string().trim().min(1).max(40), docDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
      { siteId: field('siteId'), typeCode: field('typeCode'), docDate: field('docDate') },
    );
    return s.archive.importZip(requirePrincipal(req), { ...meta, zip: file.file, zipMaxBytes: s.config.archiveZipMaxBytes });
  });

  app.post('/archive/items/:id/links', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const body = parse(z.object({ documentNumber: z.string().trim().min(1).max(60) }), req.body);
    return reply.status(201).send({ links: await s.archive.linkDocument(requirePrincipal(req), id, body.documentNumber) });
  });

  app.delete('/archive/items/:id/links/:documentId', guard, async (req, reply) => {
    const { id, documentId } = parse(z.object({ id: z.string().uuid(), documentId: z.string().uuid() }), req.params);
    await s.archive.unlinkDocument(requirePrincipal(req), id, documentId);
    return reply.status(204).send();
  });

  app.get('/archive/by-document/:id', guard, async (req) => {
    const { id } = parse(idParam, req.params);
    return { items: await s.archive.linkedItems(requirePrincipal(req), id) };
  });

  app.get('/archive/files/:id/download', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const { row, stream } = await s.archive.openDownload(requirePrincipal(req), id);
    reply.header('content-length', String(row.byteSize));
    setDownloadHeaders(reply, row.fileName, row.sha256);
    return reply.send(stream);
  });

  app.delete('/archive/items/:id', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    await s.archive.remove(requirePrincipal(req), id);
    return reply.status(204).send();
  });

  // The Navision archive: sources this person may read through, and the papers
  // NAV shows that connection's account, read live and stored nowhere.
  app.get('/archive/navision/sources', guard, async (req) => ({ items: await s.odataSources.usableSources(requirePrincipal(req)) }));

  app.get('/archive/navision/:integrationId/:sourceId/papers', guard, async (req) => {
    const { integrationId, sourceId } = parse(z.object({ integrationId: z.string().uuid(), sourceId: z.string().uuid() }), req.params);
    const { page: _p, page_size: _ps, ...filterQuery } = req.query as Record<string, unknown>;
    const q = parse(
      z
        .object({
          q: z.string().trim().max(100).optional(),
          type: z.string().trim().max(80).optional(),
          from: calendarDay.optional(),
          to: calendarDay.optional(),
        })
        .strict()
        .refine((v) => !v.from || !v.to || v.from <= v.to, { message: 'The first date is after the last date' }),
      filterQuery,
    );
    const page = pageParams(s.config, req.query as Record<string, unknown>);
    const res = await s.odataSources.browseArchive(requirePrincipal(req), integrationId, sourceId, {
      q: q.q,
      type: q.type,
      from: q.from,
      to: q.to,
      limit: page.limit,
      offset: page.offset,
    });
    return { ...res, page: page.page, pageSize: page.pageSize };
  });

  // The Navision modules mirror: published record sets this person may open through their own
  // NAV sign-in (or a shared link, read-only), read live and written straight back.
  app.get('/navision/modules', guard, async (req) => ({ items: await s.odataSources.modules(requirePrincipal(req)) }));

  app.get('/navision/modules/:integrationId/:sourceId/records', guard, async (req) => {
    const { integrationId, sourceId } = parse(z.object({ integrationId: z.string().uuid(), sourceId: z.string().uuid() }), req.params);
    const { page: _p, page_size: _ps, ...filterQuery } = req.query as Record<string, unknown>;
    const q = parse(z.object({ q: z.string().trim().max(100).optional() }).strict(), filterQuery);
    const page = pageParams(s.config, req.query as Record<string, unknown>);
    const res = await s.odataSources.moduleRecords(requirePrincipal(req), integrationId, sourceId, { q: q.q, limit: page.limit, offset: page.offset });
    return { ...res, page: page.page, pageSize: page.pageSize };
  });

  const moduleWriteBody = z
    .object({
      action: z.enum(['create', 'update', 'delete']),
      key: z.string().trim().min(1).max(200).optional(),
      values: z.record(z.string().max(80), z.union([z.string().max(2000), z.number(), z.boolean(), z.null()])).optional(),
    })
    .strict();
  app.post('/navision/modules/:integrationId/:sourceId/records', guard, async (req, reply) => {
    const { integrationId, sourceId } = parse(z.object({ integrationId: z.string().uuid(), sourceId: z.string().uuid() }), req.params);
    const body = parse(moduleWriteBody, req.body);
    const res = await s.odataSources.moduleWrite(requirePrincipal(req), integrationId, sourceId, body);
    return reply.status(res.ok ? 200 : 502).send(res);
  });

  app.get('/archive/policy', guard, async (req) => s.archive.getPolicy(requirePrincipal(req)));

  app.put('/archive/policy', guard, async (req) => {
    const body = parse(policyBody, req.body);
    return s.archive.setPolicy(requirePrincipal(req), body.autoArchiveDays);
  });

  app.post('/archive/documents/:id/file', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const r = await s.archive.fileNow(requirePrincipal(req), id);
    return reply.status(r.filed ? 201 : 200).send({ itemId: r.itemId });
  });
}
