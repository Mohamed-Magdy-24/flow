import type { FastifyInstance } from 'fastify';
import type { Services } from '../context.js';

export function systemRoutes(app: FastifyInstance, s: Services): void {
  app.get('/health', async () => ({ status: 'ok' }));
  app.get('/ready', async (_req, reply) => {
    try {
      await s.pool.query('SELECT 1');
      return { status: 'ready' };
    } catch {
      return reply.status(503).send({ status: 'unavailable' });
    }
  });
}
