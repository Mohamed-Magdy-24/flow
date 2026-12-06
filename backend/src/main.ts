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

if (config.nodeEnv === 'production' && !config.cookieSecure) {
  app.log.warn('=== COOKIE_SECURE is false while NODE_ENV=production: the sign-in cookie is not marked Secure. Set COOKIE_SECURE=true as soon as the site is served over HTTPS; false is for plain-HTTP local use only ===');
}

// First run: the setup code the Administrator sign-up asks for. Rotated and printed on every
// boot while the role is unclaimed, so the current code is always in the latest api logs;
// only its hash is stored. Once the Administrator registers, no code is ever printed again.
if (!(await services.roleClaims.isClaimed(pool, ROLE.ADMINISTRATOR))) {
  const setup = await services.setupCodes.ensure(pool, randomInt);
  if (setup.generated) {
    app.log.info(`=== FLOW SETUP CODE: ${setup.generated} === needed once, to register the Administrator account on the sign-up page`);
  }
}

// A second signal (for example Ctrl+C during a slow shutdown) is ignored: the first one is already closing everything.
let stopping = false;
const shutdown = async (signal: string): Promise<void> => {
  if (stopping) return;
  stopping = true;
  app.log.info({ signal }, 'shutting down');
  try {
    await app.close();
    await pool.end();
  } catch (err) {
    app.log.error({ err }, 'error during shutdown');
    process.exitCode = 1;
  }
  process.exit(process.exitCode ?? 0);
};
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

await app.listen({ port: config.port, host: config.host });

/** Runs a periodic job; a run that is still going when the next tick comes is skipped, not doubled. */
function every(intervalMs: number, job: () => Promise<void>): NodeJS.Timeout {
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    job().finally(() => { running = false; });
  }, intervalMs);
  timer.unref();
  return timer;
}

// Expired realtime tickets are dropped even when nobody connects, so the store stays small.
every(config.realtimeTicketSweepMs, async () => services.wsTickets.sweep());

// Waiting-time reminders and escalations. Each step instance is alerted once, so the sweep is safe to repeat.
every(config.slaSweepMinutes * 60_000, () =>
  services.sla
    .sweep({ remindAfterHours: config.slaRemindHours, escalateAfterHours: config.slaEscalateHours })
    .then((r) => { if (r.reminded + r.escalated > 0) app.log.info(r, 'sla sweep'); })
    .catch((err: unknown) => app.log.error({ err }, 'sla sweep failed')),
);

// Completed (approved) documents are filed into the archive with their attachments. Idempotent per document.
if (config.autoArchiveCompleted) {
  every(config.archiveSweepMinutes * 60_000, () =>
    services.archive
      .autoFileCompleted(config.autoArchiveBatchSize)
      .then((n) => { if (n > 0) app.log.info({ filed: n }, 'auto archive'); })
      .catch((err: unknown) => app.log.error({ err }, 'auto archive failed')),
  );
}
