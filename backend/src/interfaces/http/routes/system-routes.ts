import type { FastifyInstance } from 'fastify';
import type { Services } from '../context.js';

/**
 * Readiness: the database must answer. Live updates (the realtime listener) are reported in the
 * body but do not fail readiness, so a short listener reconnect does not take the instance out
 * of rotation; the reconnect loop keeps retrying on its own.
 */
export function systemRoutes(app: FastifyInstance, s: Services): void {
  app.get('/health', async () => ({ status: 'ok' }));
  app.get('/ready', async (_req, reply) => {
    try {
      await s.pool.query('SELECT 1');
      return { status: 'ready', realtime: s.hub.listenerConnected ? 'connected' : 'reconnecting' };
    } catch {
      return reply.status(503).send({ status: 'unavailable' });
    }
  });
}
