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
import { AlertSink } from '../../infrastructure/alerts/alert-sink.js';
import { systemRoutes } from './routes/system-routes.js';
import { authRoutes } from './routes/auth-routes.js';
import { siteRoutes } from './routes/site-routes.js';
import { roleRoutes } from './routes/role-routes.js';
import { documentRoutes } from './routes/document-routes.js';
import { signatureRoutes } from './routes/signature-routes.js';
import { notificationRoutes } from './routes/notification-routes.js';
import { pushRoutes } from './routes/push-routes.js';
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
import { budgetRoutes } from './routes/budget-routes.js';
import { paperPermissionRoutes } from './routes/paper-permission-routes.js';
import { printRoutes } from './routes/print-routes.js';
import { canvasRoutes } from './routes/canvas-routes.js';
import { pdfFormRoutes } from './routes/pdf-form-routes.js';
import { monitoringRoutes } from './routes/monitoring-routes.js';
import { configurationRoutes } from './routes/configuration-routes.js';
import { integrationRoutes } from './routes/integration-routes.js';
import { automationRoutes } from './routes/automation-routes.js';
import { etaRoutes } from './routes/eta-routes.js';
import { portalRoutes } from './routes/portal-routes.js';
import { rulesRoutes } from './routes/rules-routes.js';import { realtimeRoutes } from './routes/realtime-routes.js';
import { API_PREFIX, RATE_LIMIT_WINDOW, REALTIME_CHANNEL, REALTIME_MAX_CLIENT_PAYLOAD_BYTES } from '../../shared/constants.js';
import { DbListener } from '../../infrastructure/realtime/db-listener.js';
import { rateLimitStoreClass } from '../../infrastructure/rate-limit/rate-limit-store.js';
import { rateLimitKey } from './rate-limit-key.js';

const BODY_LIMIT_BYTES = 1_048_576;

/**
 * How long a connection may take before it is dropped, stated rather than inherited from Node's
 * defaults. Headers must arrive promptly; a whole request gets longer because attachments are
 * uploaded over factory links; an idle keep-alive socket is closed soon after its last answer.
 * No socket inactivity timeout is set: the realtime channel holds sockets open on purpose.
 */
export const SERVER_TIMEOUTS = { headersTimeoutMs: 30_000, requestTimeoutMs: 180_000, keepAliveTimeoutMs: 10_000 } as const;

/**
 * API answers carry account data, so they are not stored by any cache unless the route itself
 * said otherwise (an avatar or a signature image may name its own policy). Applied on the way
 * out so error answers are covered too, and only where the route set no Cache-Control.
 */
export function applyApiCacheControl(
  req: { url: string },
  reply: { getHeader(name: string): unknown; header(name: string, value: string): unknown },
): void {
  const path = req.url.split('?')[0] ?? '';
  if (path !== API_PREFIX && !path.startsWith(`${API_PREFIX}/`)) return;
  if (reply.getHeader('cache-control') === undefined) reply.header('cache-control', 'private, no-store');
}

export async function buildApp(s: Services, logger: boolean): Promise<FastifyInstance> {
  const hops = s.config.trustProxyHops;
  // Trust X-Forwarded-For only for the first `hops` proxies; hop 0 is the direct peer.
  const trustProxy = trustProxyOption(hops);
  // Request logs keep the path only: query strings can carry one-time tickets and other secrets.
  const loggerOptions = logger
    ? { serializers: { req: requestLogView } }
    : false;
  const fastifyOptions: FastifyServerOptions = {
    logger: loggerOptions,
    bodyLimit: BODY_LIMIT_BYTES,
    trustProxy,
    requestTimeout: SERVER_TIMEOUTS.requestTimeoutMs,
    keepAliveTimeout: SERVER_TIMEOUTS.keepAliveTimeoutMs,
  };
  const app = Fastify(fastifyOptions);
  // Fastify has no headersTimeout option; the underlying server takes it before it listens.
  app.server.headersTimeout = SERVER_TIMEOUTS.headersTimeoutMs;
  app.addHook('onSend', async (req, reply, payload) => {
    applyApiCacheControl(req, reply);
    return payload;
  });
  app.decorateRequest('principal', null);

  await app.register(helmet);
  await app.register(cors, { origin: s.config.corsOrigins, credentials: true, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['authorization', 'content-type', 'x-active-site', 'x-requested-with', 'idempotency-key'], exposedHeaders: ['idempotency-replayed'] });
  // Counted through the installation's rate-limit counter: this process's memory for the bundled
  // single-container deployment, or the shared Redis when REDIS_URL is set, so several replicas
  // count one limit between them. The limits themselves come from RATE_LIMIT_PER_MINUTE and
  // LOGIN_RATE_LIMIT_PER_MINUTE (see .env.example).
  // Authenticated requests count against the account, not the address, so a
  // factory behind one NAT address does not share one budget between
  // everyone; unauthenticated requests count against the address. The
  // credential and webhook routes pin the address key in their own config.
  await app.register(rateLimit, {
    max: s.config.rateLimitPerMinute,
    timeWindow: RATE_LIMIT_WINDOW,
    store: rateLimitStoreClass(s.rateLimitCounter),
    keyGenerator: (req) => rateLimitKey(req, (token) => s.tokens.verifyAccess(token)),
  });
  await app.register(multipart);
  await app.register(websocket, { options: { maxPayload: REALTIME_MAX_CLIENT_PAYLOAD_BYTES } });
  registerErrorHandler(app);
  rejectNulBytes(app);

  await app.register(
    async (api) => {
      systemRoutes(api, s);
      authRoutes(api, s);
      siteRoutes(api, s);
      roleRoutes(api, s);
      documentRoutes(api, s);
      signatureRoutes(api, s);
      notificationRoutes(api, s);
      pushRoutes(api, s);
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
      budgetRoutes(api, s);
      canvasRoutes(api, s);
      pdfFormRoutes(api, s);
      monitoringRoutes(api, s);
      configurationRoutes(api, s);
      integrationRoutes(api, s);
      automationRoutes(api, s);      accountRoutes(api, s);
      etaRoutes(api, s);
      portalRoutes(api, s);
      accessRequestRoutes(api, s);
      paperPermissionRoutes(api, s);
      rulesRoutes(api, s);
      printRoutes(api, s);
      realtimeRoutes(api, s);
    },
    { prefix: API_PREFIX },
  );
  // Realtime fan-out: notifications INSERTs emit pg_notify on commit; a dedicated
  // connection forwards them to the in-process hub so each recipient's sockets get a ping.
  // If that connection drops (database restart, network blip) it is re-established with a
  // short backoff instead of leaving live updates silently off until a restart.
  // Notifications are not replayed by Postgres, so after a reconnect every open socket is told to
  // refetch: anything sent while the listener was down is picked up on the next read.
  const listener = new DbListener({
    createClient: () => new pg.Client({ connectionString: s.config.databaseDirectUrl }),
    channel: REALTIME_CHANNEL,
    retryMinMs: s.config.realtime.listenerRetryMinMs,
    retryMaxMs: s.config.realtime.listenerRetryMaxMs,
    onNotification: (payload) => {
      try {
        const { userIds } = JSON.parse(payload ?? '{}') as { userIds?: string[] };
        if (Array.isArray(userIds)) s.hub.publish(userIds, { type: 'invalidate', at: new Date().toISOString() });
      } catch {
        app.log.warn('ignoring malformed realtime notification');
      }
    },
    onReconnected: () => {
      s.hub.publishAll({ type: 'invalidate', at: new Date().toISOString(), resync: true });
    },
    onStateChange: (connected) => {
      s.hub.listenerConnected = connected;
    },
    log: {
      info: (msg) => app.log.info(msg),
      warn: (detail, msg) => app.log.warn(detail, msg),
    },
  });
  // Pings every open socket so dead connections (no close event) are dropped.
  const heartbeat = setInterval(() => s.hub.heartbeat(), s.config.realtime.heartbeatMs);
  heartbeat.unref();
  // Dashboard summaries are cached for a few minutes. Any successful write can change what they
  // show, so it clears them: the alternative is a person refreshing a dashboard and seeing the
  // numbers from before the paper they just submitted. A refused write changed nothing, so it
  // must not clear the cache either -- otherwise a stream of failing requests keeps every
  // dashboard view on the uncached aggregate path.
  // 2am alerts: bursts of 5xx or failed sign-ins notify the operator once
  // per cooldown (counts only, no user data). Disabled without a webhook.
  const alerts = new AlertSink({
    webhookUrl: s.config.alerts.webhookUrl,
    thresholds: {
      server_errors: s.config.alerts.serverErrorThreshold,
      auth_failures: s.config.alerts.authFailureThreshold,
    },
  });
  app.addHook('onResponse', async (req, reply) => {
    const write = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
    if (write && reply.statusCode < 400) s.dashboards.invalidate();
    if (reply.statusCode >= 500) alerts.record('server_errors');
    if (reply.statusCode === 401 && req.url.startsWith('/api/v1/auth/login')) alerts.record('auth_failures');
  });

  app.addHook('onClose', async () => {
    clearInterval(heartbeat);
    await listener.stop();
    await s.rateLimitCounter.close();
  });
  await listener.start();

  return app;
}

/** Trust X-Forwarded-For only for the first `hops` proxies. Hop 0 is the direct peer, so `hops` 0 trusts no forwarded address. */
export function trustProxyOption(hops: number): boolean | ((address: string, hop: number) => boolean) {
  return hops > 0 ? (_address: string, hop: number) => hop < hops : false;
}
