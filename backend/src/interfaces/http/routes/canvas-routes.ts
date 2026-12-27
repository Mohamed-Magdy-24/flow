import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticateWith } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { canvasInput } from '../../../application/canvas-service.js';

const idParam = z.object({ id: z.string().uuid() });

/** The two canvases: a cycle's nodes, and a document type's own paper. */
export function canvasRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticateWith(s, 'admin.documentTypes') };
  app.get('/admin/cycles', guard, async (req) => ({ items: await s.canvases.listCycles(requirePrincipal(req)) }));
  app.put('/admin/cycles/:id', guard, async (req) =>
    s.canvases.saveCycle(requirePrincipal(req), parse(idParam, req.params).id, parse(canvasInput, req.body)),
  );
  app.get('/admin/document-types/:id/canvas', guard, async (req) =>
    s.canvases.getTypeCanvas(requirePrincipal(req), parse(idParam, req.params).id),
  );
  app.put('/admin/document-types/:id/canvas', guard, async (req) =>
    s.canvases.saveTypeCanvas(requirePrincipal(req), parse(idParam, req.params).id, parse(canvasInput, req.body)),
  );
  app.put("/admin/cycles/:id/draft", guard, async (req) =>
    s.canvases.saveCycleDraft(requirePrincipal(req), parse(idParam, req.params).id, parse(canvasInput, req.body)),
  );
  app.get("/admin/cycles/:id/versions", guard, async (req) => ({ items: await s.canvases.cycleHistory(requirePrincipal(req), parse(idParam, req.params).id) }));
  app.post("/admin/cycles/:id/publish", guard, async (req) =>
    s.canvases.publishCycleDraft(requirePrincipal(req), parse(idParam, req.params).id),
  );
  app.post("/admin/cycles/:id/rollback/:version", guard, async (req) => {
    const p = parse(z.object({ id: z.string().uuid(), version: z.coerce.number().int().positive() }), req.params);
    return s.canvases.rollbackCycle(requirePrincipal(req), p.id, p.version);
  });
}
