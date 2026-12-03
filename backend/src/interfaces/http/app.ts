import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import type { Services } from './context.js';
import { registerErrorHandler } from './error-handler.js';
import { systemRoutes } from './routes/system-routes.js';
import { authRoutes } from './routes/auth-routes.js';
import { siteRoutes } from './routes/site-routes.js';
import { documentRoutes } from './routes/document-routes.js';
import { notificationRoutes } from './routes/notification-routes.js';

const API_PREFIX = '/api/v1';
const BODY_LIMIT_BYTES = 1_048_576;

export async function buildApp(s: Services, logger: boolean): Promise<FastifyInstance> {
  const app = Fastify({ logger, bodyLimit: BODY_LIMIT_BYTES, trustProxy: true });
  app.decorateRequest('principal', null);

  await app.register(helmet);
  await app.register(cors, { origin: s.config.corsOrigins, allowedHeaders: ['authorization', 'content-type', 'x-active-site'] });
  await app.register(rateLimit, { max: s.config.rateLimitPerMinute, timeWindow: '1 minute' });
  registerErrorHandler(app);

  await app.register(
    async (api) => {
      systemRoutes(api, s);
      authRoutes(api, s);
      siteRoutes(api, s);
      documentRoutes(api, s);
      notificationRoutes(api, s);
    },
    { prefix: API_PREFIX },
  );
  return app;
}
