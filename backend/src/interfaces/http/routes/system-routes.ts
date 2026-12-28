import type { FastifyInstance } from 'fastify';
import type { Services } from '../context.js';
import { ReadinessChecker } from '../readiness.js';
import { MIGRATIONS_DIR } from '../../../infrastructure/db/migrate.js';

/** Liveness answers with this one status when the process is up. */
const HealthStatus = { Ok: 'ok' } as const;

/**
 * Liveness and readiness, deliberately separate probes.
 *
 * /health is liveness: the process is up. It touches no dependency, so an
 * orchestrator never restart-loops a healthy process over a database outage.
 *
 * /ready is readiness: the database answers, every shipped migration is
 * applied, and attachment storage is writable; anything else answers 503 so
 * the instance stays out of rotation. The rate-limit store and the realtime
 * listener are reported in the body but do not fail readiness, because both
 * degrade by design (per-process counting, reconnect with refetch) while
 * the instance keeps serving correctly. See readiness.ts.
 */
export function systemRoutes(app: FastifyInstance, s: Services): void {
  const readiness = new ReadinessChecker({
    pool: s.pool,
    migrationsDir: MIGRATIONS_DIR,
    attachmentsDir: s.config.attachmentsDir,
    rateLimitCounter: s.rateLimitCounter,
    redisConfigured: s.config.redisUrl !== null,
    realtimeConnected: () => s.hub.listenerConnected,
  });

  app.get('/health', async () => ({ status: HealthStatus.Ok }));
  app.get('/ready', async (_req, reply) => {
    const report = await readiness.check();
    const body = {
      status: report.ready ? 'ready' : 'unavailable',
      realtime: report.checks.realtime,
      checks: report.checks,
      ...(report.migrationsPending !== undefined ? { migrationsPending: report.migrationsPending } : {}),
    };
    return report.ready ? body : reply.status(503).send(body);
  });
}
