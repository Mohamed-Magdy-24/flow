import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { pageParams, parse } from '../validation.js';
import { portalActionInput, portalConnectInput } from '../../../application/portal-service.js';

const idParam = z.object({ id: z.string().uuid() });
const paperParams = z.object({ id: z.string().uuid(), uuid: z.string().min(1).max(200) });
const calendarDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const papersQuery = z
  .object({
    q: z.string().trim().max(100).optional(),
    type: z.string().trim().max(40).optional(),
    from: calendarDay.optional(),
    to: calendarDay.optional(),
  })
  .strict()
  .refine((v) => !v.from || !v.to || v.from <= v.to, { message: 'The first date is after the last date' });
const pdfQuery = z.object({ download: z.enum(['0', '1']).optional() }).strict();

/**
 * The Portal: sign in with a Tax Portal user, read that company's papers,
 * open one as PDF (inline, so it can be printed) or download it, and control
 * a paper — accept, reject or cancel — from inside Flow. Every route is the
 * connection owner's alone, and no route returns the password.
 */
export function portalRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/portal/connections', guard, async (req) => ({ items: await s.portal.list(requirePrincipal(req)) }));

  app.post('/portal/connections', guard, async (req, reply) =>
    reply.status(201).send(await s.portal.connect(requirePrincipal(req), parse(portalConnectInput, req.body))),
  );

  app.delete('/portal/connections/:id', guard, async (req, reply) => {
    await s.portal.disconnect(requirePrincipal(req), parse(idParam, req.params).id);
    return reply.status(204).send();
  });

  app.get('/portal/connections/:id/papers', guard, async (req) => {
    const { id } = parse(idParam, req.params);
    const { page: _page, page_size: _pageSize, ...filterQuery } = req.query as {[key: string]: unknown};
    const q = parse(papersQuery, filterQuery);
    const page = pageParams(s.config, req.query as {[key: string]: unknown});
    const res = await s.portal.papers(requirePrincipal(req), id, {
      q: q.q,
      type: q.type,
      from: q.from,
      to: q.to,
      page: page.page,
      pageSize: page.pageSize,
    });
    return { ...res, page: page.page, pageSize: page.pageSize };
  });

  app.get('/portal/connections/:id/papers/:uuid/pdf', guard, async (req, reply) => {
    const { id, uuid } = parse(paperParams, req.params);
    const { download } = parse(pdfQuery, req.query);
    const { bytes, fileName } = await s.portal.paperPdf(requirePrincipal(req), id, uuid);
    reply.header('content-type', 'application/pdf');
    reply.header('x-content-type-options', 'nosniff');
    reply.header('content-length', String(bytes.length));
    reply.header(
      'content-disposition',
      `${download === '1' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    );
    return reply.send(bytes);
  });

  app.post('/portal/connections/:id/papers/:uuid/action', guard, async (req) => {
    const { id, uuid } = parse(paperParams, req.params);
    return s.portal.act(requirePrincipal(req), id, uuid, parse(portalActionInput, req.body));
  });
}
