import { loadConfig } from './config/env.js';
import { composeServices } from './composition.js';
import { createPool } from './infrastructure/db/pool.js';
import { buildApp } from './interfaces/http/app.js';

const config = loadConfig();
const pool = createPool(config.databaseUrl, { max: config.db.poolMax, idleTimeoutMs: config.db.idleTimeoutMs, statementTimeoutMs: config.db.statementTimeoutMs });
const services = composeServices(pool, config);
const app = await buildApp(services, true);

const shutdown = async (signal: string): Promise<void> => {
  app.log.info({ signal }, 'shutting down');
  await app.close();
  await pool.end();
  process.exit(0);
};
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

await app.listen({ port: config.port, host: '0.0.0.0' });

// Waiting-time reminders and escalations. Each step instance is alerted once, so the sweep is safe to repeat.
const sweepTimer = setInterval(() => {
  services.sla
    .sweep({ remindAfterHours: config.slaRemindHours, escalateAfterHours: config.slaEscalateHours })
    .then((r) => { if (r.reminded + r.escalated > 0) app.log.info(r, 'sla sweep'); })
    .catch((err: unknown) => app.log.error({ err }, 'sla sweep failed'));
}, config.slaSweepMinutes * 60_000);
sweepTimer.unref();

// Completed (approved) documents are filed into the archive with their attachments. Idempotent per document.
if (config.autoArchiveCompleted) {
  const archiveTimer = setInterval(() => {
    services.archive
      .autoFileCompleted(50)
      .then((n) => { if (n > 0) app.log.info({ filed: n }, 'auto archive'); })
      .catch((err: unknown) => app.log.error({ err }, 'auto archive failed'));
  }, config.slaSweepMinutes * 60_000);
  archiveTimer.unref();
}
