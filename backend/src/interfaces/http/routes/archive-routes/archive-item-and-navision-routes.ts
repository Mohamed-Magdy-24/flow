import { setDownloadHeaders } from '../../download-headers.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../context.js';
import { requirePrincipal } from '../../context.js';
import { authenticate } from '../../auth-hooks.js';
import { pageParams, parse } from '../../validation.js';
import { invalid } from '../../../../shared/errors.js';
import { createBody, idParam, searchQuery, MULTIPART_ALLOWANCE_BYTES, BYTES_PER_MB, calendarDay } from './archive-route-inputs.js';

export function registerArchiveItemRoutes(app: FastifyInstance, s: Services) {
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
    const { page: _page, page_size: _pageSize, ...filterQuery } = req.query as {[key: string]: unknown};
    const q = parse(searchQuery, filterQuery);
    const page = pageParams(s.config, req.query as {[key: string]: unknown});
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
      whose: q.whose,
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
app.get('/archive/navision/sources', guard, async (req) => ({ items: await s.odataSources.usableSources(requirePrincipal(req)) }));
app.get('/archive/navision/:integrationId/:sourceId/papers', guard, async (req) => {
    const { integrationId, sourceId } = parse(z.object({ integrationId: z.string().uuid(), sourceId: z.string().uuid() }), req.params);
    const { page: _p, page_size: _ps, ...filterQuery } = req.query as {[key: string]: unknown};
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
    const page = pageParams(s.config, req.query as {[key: string]: unknown});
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
app.get('/navision/modules', guard, async (req) => ({ items: await s.odataSources.modules(requirePrincipal(req)) }));
// The Navision companies on the one server address. Discovery is the administrator's, on the company
// connection; a person's own sign-in is theirs, on their own link; the assignment is the administrator's.
app.get('/navision/companies', guard, async (req) => s.odataSources.myCompanies(requirePrincipal(req)));
app.get('/navision/companies/all', guard, async (req) => s.odataSources.allCompanies(requirePrincipal(req)));
app.post('/navision/companies/:integrationId/:sourceId/discover', guard, async (req) => {
    const { integrationId, sourceId } = parse(z.object({ integrationId: z.string().uuid(), sourceId: z.string().uuid() }), req.params);
    return s.odataSources.discoverCompanies(requirePrincipal(req), integrationId, sourceId);
  });
app.post('/navision/companies/:integrationId/:sourceId/sign-in', guard, async (req) => {
    const { integrationId, sourceId } = parse(z.object({ integrationId: z.string().uuid(), sourceId: z.string().uuid() }), req.params);
    return s.odataSources.signInForCompanies(requirePrincipal(req), integrationId, sourceId);
  });
app.put('/navision/companies/:companyId/assignment', guard, async (req) => {
    const { companyId } = parse(z.object({ companyId: z.string().uuid() }), req.params);
    const body = parse(z.object({ userId: z.string().uuid(), assigned: z.boolean() }).strict(), req.body);
    return s.odataSources.assignCompany(requirePrincipal(req), companyId, body.userId, body.assigned);
  });
app.get('/navision/modules/:integrationId/:sourceId/reachable', guard, async (req) => {
    const { integrationId, sourceId } = parse(z.object({ integrationId: z.string().uuid(), sourceId: z.string().uuid() }), req.params);
    return s.odataSources.moduleList(requirePrincipal(req), integrationId, sourceId);
  });
app.get('/navision/modules/:integrationId/:sourceId/records', guard, async (req) => {
    const { integrationId, sourceId } = parse(z.object({ integrationId: z.string().uuid(), sourceId: z.string().uuid() }), req.params);
    const { page: _p, page_size: _ps, ...filterQuery } = req.query as {[key: string]: unknown};
    const q = parse(z.object({ q: z.string().trim().max(100).optional() }).strict(), filterQuery);
    const page = pageParams(s.config, req.query as {[key: string]: unknown});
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
return { guard, moduleWriteBody };
}
