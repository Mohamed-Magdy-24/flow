import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import websocket from '@fastify/websocket';
import pg from 'pg';
import type { Services } from '../context.js';
import { registerErrorHandler } from '../error-handler.js';
import { rejectNulBytes } from '../reject-nul-bytes.js';
import { requestLogView } from '../request-log.js';
import { AlertSink } from '../../../infrastructure/alerts/alert-sink.js';
import { systemRoutes } from '../routes/system-routes.js';
import { authRoutes } from '../routes/auth-routes.js'; import { oidcRoutes } from '../routes/oidc-routes.js';
import { siteRoutes } from '../routes/site-routes.js';
import { roleRoutes } from '../routes/role-routes.js';
import { documentRoutes } from '../routes/document-routes.js';
import { signatureRoutes } from '../routes/signature-routes.js';
import { notificationRoutes } from '../routes/notification-routes.js';
import { pushRoutes } from '../routes/push-routes.js';
import { attachmentRoutes } from '../routes/attachment-routes.js';
import { archiveRoutes } from '../routes/archive-routes.js';
import { chatRoutes } from '../routes/chat-routes.js';
import { delegationRoutes } from '../routes/delegation-routes.js';
import { dmRoutes } from '../routes/dm-routes.js';
import { peopleRoutes } from '../routes/people-routes.js';
import { trackingRoutes } from '../routes/tracking-routes.js';
import { dashboardRoutes } from '../routes/dashboard-routes.js';
import { searchRoutes } from '../routes/search-routes.js';
import { savedFilterRoutes } from '../routes/saved-filter-routes.js';
import { auditRoutes } from '../routes/audit-routes.js';
import { notificationAndAuditRoutes } from '../routes/notification-and-audit-routes.js';
import { accountRoutes } from '../routes/account-routes.js';
import { accessRequestRoutes } from '../routes/access-request-routes.js';
import { documentAdminRoutes } from '../routes/document-admin-routes.js';
import { budgetRoutes } from '../routes/budget-routes.js';
import { paperPermissionRoutes } from '../routes/paper-permission-routes.js';
import { printRoutes } from '../routes/print-routes.js';
import { suggestionsRoutes } from '../routes/suggestions-routes.js';
import { canvasRoutes } from '../routes/canvas-routes.js';
import { pdfFormRoutes } from '../routes/pdf-form-routes.js';
import { monitoringRoutes } from '../routes/monitoring-routes.js';
import { configurationRoutes } from '../routes/configuration-routes.js';
import { csvImportRoutes } from '../routes/csv-import-routes.js';
import { integrationRoutes } from '../routes/integration-routes.js';
import { outboundDestinationRoutes } from '../routes/outbound-destination-routes.js';
import { automationRoutes } from '../routes/automation-routes.js';
import { etaRoutes } from '../routes/eta-routes.js';
import { portalRoutes } from '../routes/portal-routes.js';
import { rulesRoutes } from '../routes/rules-routes.js';
import { privilegeChangeRoutes } from '../routes/privilege-change-routes.js';
import { realtimeRoutes } from '../routes/realtime-routes.js';
import { API_PREFIX, RATE_LIMIT_WINDOW, REALTIME_CHANNEL, REALTIME_MAX_CLIENT_PAYLOAD_BYTES } from '../../../shared/constants.js';
import { DbListener } from '../../../infrastructure/realtime/db-listener.js';
import { rateLimitStoreClass } from '../../../infrastructure/rate-limit/rate-limit-store.js';
import { rateLimitKey } from '../rate-limit-key.js';

export const BODY_LIMIT_BYTES = 1_048_576;

export const SERVER_TIMEOUTS = { headersTimeoutMs: 30_000, requestTimeoutMs: 180_000, keepAliveTimeoutMs: 10_000 } as const;

export function applyApiCacheControl(
  req: { url: string },
  reply: { getHeader(name: string): unknown; header(name: string, value: string): unknown },
): void {
  const path = req.url.split('?')[0] ?? '';
  if (path !== API_PREFIX && !path.startsWith(`${API_PREFIX}/`)) return;
  if (reply.getHeader('cache-control') === undefined) reply.header('cache-control', 'private, no-store');
}

export async function assembleApp(s: Services, logger: boolean) {
const hops = s.config.trustProxyHops;
const trustProxy = trustProxyOption(hops);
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
app.server.headersTimeout = SERVER_TIMEOUTS.headersTimeoutMs;
app.addHook('onSend', async (req, reply, payload) => {
    applyApiCacheControl(req, reply);
    return payload;
  });
app.decorateRequest('principal', null);
await app.register(helmet);
await app.register(cors, { origin: s.config.corsOrigins, credentials: true, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['authorization', 'content-type', 'x-active-site', 'x-requested-with', 'idempotency-key'], exposedHeaders: ['idempotency-replayed'] });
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
      authRoutes(api, s); oidcRoutes(api, s);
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
      dmRoutes(api, s); peopleRoutes(api, s);
      dashboardRoutes(api, s);
      searchRoutes(api, s);
      trackingRoutes(api, s);
      savedFilterRoutes(api, s);
      auditRoutes(api, s);
      notificationAndAuditRoutes(api, s);
      documentAdminRoutes(api, s);
      budgetRoutes(api, s);
      canvasRoutes(api, s);
      pdfFormRoutes(api, s);
      monitoringRoutes(api, s);
      configurationRoutes(api, s);
      csvImportRoutes(api, s);
      integrationRoutes(api, s);
      outboundDestinationRoutes(api, s);
      automationRoutes(api, s);      accountRoutes(api, s);
      etaRoutes(api, s);
      portalRoutes(api, s);
      accessRequestRoutes(api, s);
      paperPermissionRoutes(api, s);
      rulesRoutes(api, s);
      privilegeChangeRoutes(api, s);
      printRoutes(api, s);
      suggestionsRoutes(api, s);
      realtimeRoutes(api, s);
    },
    { prefix: API_PREFIX },
  );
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
const heartbeat = setInterval(() => s.hub.heartbeat(), s.config.realtime.heartbeatMs);
heartbeat.unref();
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

export async function buildApp(s: Services, logger: boolean): Promise<FastifyInstance> {
return await assembleApp(s, logger);
}

export function trustProxyOption(hops: number): boolean | ((address: string, hop: number) => boolean) {
  return hops > 0 ? (_address: string, hop: number) => hop < hops : false;
}
