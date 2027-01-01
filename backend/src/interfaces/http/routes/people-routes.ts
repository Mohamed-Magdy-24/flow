import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { PeopleProfileService } from '../../../application/people-profile-service.js';

const idParam = z.object({ id: z.string().uuid() });

/**
 * A colleague's profile, which the new-member notice opens (his section 15). The facts are the ones the
 * system already holds; the figures belong to the monitoring screen and appear only for a viewer who may
 * open that screen.
 */
export function peopleRoutes(app: FastifyInstance, s: Services): void {
  const profiles = new PeopleProfileService(s.pool, s.users, s.monitoring);
  app.get('/people/:id', { preHandler: authenticate(s) }, async (req) => {
    const { id } = parse(idParam, req.params);
    return profiles.profile(requirePrincipal(req), id);
  });
}
