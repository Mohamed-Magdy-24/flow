import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import websocket from '@fastify/websocket';
import pg from 'pg';
import type { Services } from './context.js';
import { registerErrorHandler } from './error-handler.js';
import { rejectNulBytes } from './reject-nul-bytes.js';
import { requestLogView } from './request-log.js';
import { systemRoutes } from './routes/system-routes.js';
import { authRoutes } from './routes/auth-routes.js';
import { siteRoutes } from './routes/site-routes.js';
import { documentRoutes } from './routes/document-routes.js';
import { notificationRoutes } from './routes/notification-routes.js';
import { attachmentRoutes } from './routes/attachment-routes.js';
import { archiveRoutes } from './routes/archive-routes.js';
import { chatRoutes } from './routes/chat-routes.js';
import { delegationRoutes } from './routes/delegation-routes.js';
import { dmRoutes } from './routes/dm-routes.js';
import { trackingRoutes } from './routes/tracking-routes.js';
import { dashboardRoutes } from './routes/dashboard-routes.js';
import { savedFilterRoutes } from './routes/saved-filter-routes.js';
import { auditRoutes } from './routes/audit-routes.js';
import { accountRoutes } from './routes/account-routes.js';
import { accessRequestRoutes } from './routes/access-request-routes.js';
import { documentAdminRoutes } from './routes/document-admin-routes.js';
import { realtimeRoutes } from './routes/realtime-routes.js';
import { API_PREFIX } from '../../shared/constants.js';

const BODY_LIMIT_BYTES = 1_048_576;

export async function buildApp(s: Services, logger: boolean): Promise<FastifyInstance> {
  const hops = s.config.trustProxyHops;
  // Trust X-Forwarded-For only for the first `hops` proxies; hop 0 is the direct peer.
  const trustProxy = trustProxyOption(hops);
  // Request logs keep the path only: query strings can carry one-time tickets and other secrets.
  const loggerOptions = logger
    ? { serializers: { req: requestLogView } }
    : false;
  const fastifyOptions: FastifyServerOptions = { logger: loggerOptions, bodyLimit: BODY_LIMIT_BYTES, trustProxy };
  const app = Fastify(fastifyOptions);
  app.decorateRequest('principal', null);

  await app.register(helmet);
  await app.register(cors, { origin: s.config.corsOrigins, credentials: true, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['authorization', 'content-type', 'x-active-site', 'x-requested-with'] });
  // In-memory per process: correct for the single-container compose deployment. A multi-replica
  // deployment would need a shared (database/Redis) store here to make the limit global.
  await app.register(rateLimit, { max: s.config.rateLimitPerMinute, timeWindow: '1 minute' });
  await app.register(multipart);
  await app.register(websocket, { options: { maxPayload: 1024 } });
  registerErrorHandler(app);
  rejectNulBytes(app);

  await app.register(
    async (api) => {
      systemRoutes(api, s);
      authRoutes(api, s);
      siteRoutes(api, s);
      documentRoutes(api, s);
      notificationRoutes(api, s);
      attachmentRoutes(api, s);
      archiveRoutes(api, s);
      chatRoutes(api, s);
      delegationRoutes(api, s);
      dmRoutes(api, s);
      dashboardRoutes(api, s);
      trackingRoutes(api, s);
      savedFilterRoutes(api, s);
      auditRoutes(api, s);
      documentAdminRoutes(api, s);
      accountRoutes(api, s);
      accessRequestRoutes(api, s);
      realtimeRoutes(api, s);
    },
    { prefix: API_PREFIX },
  );
  // Realtime fan-out: notifications INSERTs emit pg_notify on commit; a dedicated
  // connection forwards them to the in-process hub so each recipient's sockets get a ping.
  // If that connection drops (database restart, network blip) it is re-established with a
  // short backoff instead of leaving live updates silently off until a restart.
  let listener: pg.Client | null = null;
  let listenerClosed = false;
  let listenerRetry: NodeJS.Timeout | null = null;
  const openListener = async (): Promise<void> => {
    if (listenerClosed) return;
    const client = new pg.Client({ connectionString: s.config.databaseUrl });
    client.on('notification', (msg) => {
      try {
        const { userIds } = JSON.parse(msg.payload ?? '{}') as { userIds?: string[] };
        if (Array.isArray(userIds)) s.hub.publish(userIds, { type: 'invalidate', at: new Date().toISOString() });
      } catch {
        app.log.warn({ payload: msg.payload }, 'ignoring malformed realtime notification');
      }
    });
    client.on('error', (err) => {
      app.log.warn({ err }, 'realtime listener error; reconnecting');
      if (listener === client) listener = null;
      client.end().catch(() => undefined);
      scheduleListenerRetry();
    });
    try {
      await client.connect();
      await client.query('LISTEN flow_realtime');
      listener = client;
      app.log.info('realtime listener connected');
    } catch (err) {
      app.log.warn({ err }, 'realtime listener unavailable; retrying');
      client.end().catch(() => undefined);
      scheduleListenerRetry();
    }
  };
  const scheduleListenerRetry = (): void => {
    if (listenerClosed || listenerRetry) return;
    listenerRetry = setTimeout(() => {
      listenerRetry = null;
      void openListener();
    }, 5_000);
    listenerRetry.unref();
  };
  app.addHook('onClose', async () => {
    listenerClosed = true;
    if (listenerRetry) clearTimeout(listenerRetry);
    await listener?.end().catch(() => undefined);
  });
  await openListener();

  return app;
}

/** Trust X-Forwarded-For only for the first `hops` proxies. Hop 0 is the direct peer, so `hops` 0 trusts no forwarded address. */
export function trustProxyOption(hops: number): boolean | ((address: string, hop: number) => boolean) {
  return hops > 0 ? (_address: string, hop: number) => hop < hops : false;
}
