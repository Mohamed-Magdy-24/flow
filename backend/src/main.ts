import { loadConfig } from './config/env.js';
import { composeServices } from './composition.js';
import { createPool } from './infrastructure/db/pool.js';
import { buildApp } from './interfaces/http/app.js';
import { randomInt } from 'node:crypto';
import { ROLE } from './domain/roles.js';

const config = loadConfig();
const pool = createPool(config.databaseUrl, { max: config.db.poolMax, idleTimeoutMs: config.db.idleTimeoutMs, statementTimeoutMs: config.db.statementTimeoutMs });
const services = composeServices(pool, config);
const app = await buildApp(services, true);

// First run: the one-time setup code that the Administrator sign-up asks for. Generated once,
// printed once; only its hash is stored. Later boots only say whether one is still unclaimed.
if (!(await services.roleClaims.isClaimed(pool, ROLE.ADMINISTRATOR))) {
  const setup = await services.setupCodes.ensure(pool, randomInt);
  if (setup.generated) {
    app.log.info(`=== FLOW SETUP CODE: ${setup.generated} === needed once, to register the Administrator account; it is stored hashed and never printed again`);
  } else if (setup.pending) {
    app.log.info('an Administrator setup code was already issued (see the first-boot log line); the role is still unclaimed');
  }
}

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
