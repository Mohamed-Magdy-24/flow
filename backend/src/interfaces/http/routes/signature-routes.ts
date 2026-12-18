import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { RATE_LIMIT_WINDOW } from '../../../shared/constants.js';

/**
 * A stored signature is the extracted PNG the client made from the drawing
 * or photograph; the original picture never reaches the server. The shape
 * still names both types so a JPEG is refused by the service with the
 * reason, not by the schema with a shape error.
 */
const signatureImage = z.object({ mime: z.enum(['image/png', 'image/jpeg']), data: z.string().min(1).max(1_000_000) }).strict();
const createBody = z
  .object({
    label: z.string().max(120).nullish(),
    activate: z.boolean().optional(),
    mime: z.enum(['image/png', 'image/jpeg']),
    data: z.string().min(1).max(1_000_000),
  })
  .strict();
const updateBody = z
  .object({
    label: z.string().max(120).nullish(),
    signature: signatureImage.optional(),
  })
  .strict();
const idParam = z.object({ id: z.string().uuid() });

/**
 * A manager's signatures: theirs alone. They keep several labelled
 * signatures and one of them is active; every approval they give carries
 * the active one, stamped with their name and Flow ID. There is no route
 * that reads or changes another account's signature: an id that belongs to
 * someone else answers exactly like an id that does not exist.
 *
 * The singular /me/signature routes are the active signature, kept for the
 * clients that predate several signatures.
 */
export function signatureRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };
  const guardedWrite = { ...guard, config: { rateLimit: { max: 20, timeWindow: RATE_LIMIT_WINDOW } } };

  const sendImage = (reply: { header(name: string, value: string): unknown; send(body: Buffer): unknown }, image: { mime: string; bytes: Buffer }) => {
    reply.header('content-type', image.mime);
    reply.header('cache-control', 'private, no-store');
    reply.header('x-content-type-options', 'nosniff');
    return reply.send(image.bytes);
  };

  app.get('/me/signatures', guard, async (req) => ({ items: await s.signatures.list(requirePrincipal(req)) }));

  app.post('/me/signatures', guardedWrite, async (req, reply) => {
    const made = await s.signatures.create(requirePrincipal(req), parse(createBody, req.body));
    return reply.status(201).send(made);
  });

  app.get('/me/signatures/:id/image', guard, async (req, reply) => {
    const image = await s.signatures.image(requirePrincipal(req), parse(idParam, req.params).id);
    return sendImage(reply, image);
  });

  app.patch('/me/signatures/:id', guardedWrite, async (req) =>
    s.signatures.update(requirePrincipal(req), parse(idParam, req.params).id, parse(updateBody, req.body)),
  );

  app.post('/me/signatures/:id/activate', guardedWrite, async (req) =>
    s.signatures.activate(requirePrincipal(req), parse(idParam, req.params).id),
  );

  app.delete('/me/signatures/:id', guardedWrite, async (req, reply) => {
    await s.signatures.removeOne(requirePrincipal(req), parse(idParam, req.params).id);
    return reply.status(204).send();
  });

  // The active signature, for clients that know only one.
  app.get('/me/signature', guard, async (req, reply) => sendImage(reply, await s.signatures.mine(requirePrincipal(req))));

  app.put('/me/signature', guardedWrite, async (req, reply) => {
    await s.signatures.set(requirePrincipal(req), parse(signatureImage, req.body));
    return reply.status(204).send();
  });

  app.delete('/me/signature', guardedWrite, async (req, reply) => {
    await s.signatures.remove(requirePrincipal(req));
    return reply.status(204).send();
  });
}
