import { loadDotEnv } from './config/load-dotenv.js';
import { loadConfig } from './config/env.js';
import { composeServices } from './composition.js';
import { createPool } from './infrastructure/db/pool.js';
import { assertRuntimeDbRole } from './infrastructure/db/runtime-role-check.js';
import { runAsSystem } from './shared/tenant-context.js';
import { JOB_LOCK, runExclusive } from './infrastructure/db/job-lock.js';
import { buildApp } from './interfaces/http/app.js';
import { randomInt } from 'node:crypto';
import { ROLE } from './domain/roles.js';
import { removeSetupCodeFile, writeSetupCodeFile } from './infrastructure/security/setup-code-file.js';
import { MS_PER_MINUTE } from './shared/constants.js';
import { assertCapabilityCoverage } from './domain/rules/coverage.js';
import { scheduleImapPoller } from './application/productivity/imap-schedule.js';

// The command line tools read the same .env the server does, so a documented local run works as written.
loadDotEnv();

const config = loadConfig();
const pool = createPool(config.databaseUrl, { max: config.db.poolMax, idleTimeoutMs: config.db.idleTimeoutMs, statementTimeoutMs: config.db.statementTimeoutMs, connectTimeoutMs: config.db.connectTimeoutMs });
// Scheduled jobs hold session-level advisory locks, which do not survive a transaction pooler
// (PgBouncer): the lock connections go direct. The jobs themselves still run on the main pool.
// One connection per job lock is the ceiling; eight covers every lock below with headroom.
const directPool = createPool(config.databaseDirectUrl, { max: 8, idleTimeoutMs: config.db.idleTimeoutMs, connectTimeoutMs: config.db.connectTimeoutMs });
// Both runtime connections must be the least-privilege role (flow_app): an owner,
// superuser or BYPASSRLS runtime silently defeats every RLS policy, so production
// refuses to start rather than serve traffic unscoped (see runtime-role-check.ts).
await assertRuntimeDbRole(pool, 'DATABASE_URL', config.nodeEnv);
await assertRuntimeDbRole(directPool, 'DATABASE_DIRECT_URL', config.nodeEnv);
const services = composeServices(pool, config);
// The catalog and the rules must agree before the server answers one request: a capability with no
// rule is a right nobody can hold, and a rule naming nothing can never match.
// Bootstrap is a named system caller: no principal exists yet.
await runAsSystem(() => assertCapabilityCoverage(pool));
const app = await buildApp(services, true);
if (config.nodeEnv === 'production' && !config.cookieSecure) {
  app.log.warn('=== COOKIE_SECURE is false while NODE_ENV=production: the sign-in cookie is not marked Secure. Set COOKIE_SECURE=true as soon as the site is served over HTTPS; false is for plain-HTTP local use only ===');
}
// First run: the setup code the Administrator sign-up asks for. Rotated on every boot while the role is
// unclaimed; only its hash is stored. The code goes to the setup code file when one is configured (never to the
// logs in production); in development it is also printed, for convenience. Once the Administrator registers,
// no code is printed again and the file is removed.
if (!(await runAsSystem(() => services.roleClaims.isClaimed(pool, ROLE.ADMINISTRATOR)))) {
  const setup = await runAsSystem(() => services.setupCodes.ensure(pool, randomInt));
  if (setup.generated) {
    if (config.setupCodeFile) {
      await writeSetupCodeFile(config.setupCodeFile, setup.generated);
      app.log.info('=== FLOW SETUP CODE written to the setup code file; it is needed once to register the Administrator account ===');
    } else if (config.nodeEnv !== 'production') {
      app.log.info(`=== FLOW SETUP CODE: ${setup.generated} === needed once, to register the Administrator account on the sign-up page`);
    } else {
      app.log.warn('=== FLOW SETUP CODE not shown: SETUP_CODE_FILE is not set, so the first Administrator cannot be registered ===');
    }
  }
} else if (config.setupCodeFile) {
  await removeSetupCodeFile(config.setupCodeFile);
}
// A second signal (for example Ctrl+C during a slow shutdown) is ignored: the first one is already closing everything.
let stopping = false;
const shutdown = async (signal: string): Promise<void> => {
  if (stopping) return;
  stopping = true;
  app.log.info({ signal }, 'shutting down');
  try {
    await app.close();
    await directPool.end();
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

/**
 * Runs a periodic job; a run that is still going when the next tick comes is skipped, not doubled.
 * Every timer here is a named background caller, so each run carries the explicit
 * system tenant context (cross-site sweeps: SLA, deadlines, integration/paper push,
 * automation, retention, auto-archive, push dispatch, realtime tickets). A
 * transaction without a context is fail-closed, never silently system.
 */
function every(intervalMs: number, job: () => Promise<unknown>): NodeJS.Timeout {
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    runAsSystem(job).finally(() => { running = false; });
  }, intervalMs);
  timer.unref();
  return timer;
}

// Expired realtime tickets are dropped even when nobody connects, so the store stays small.
every(config.realtimeTicketSweepMs, async () => services.wsTickets.sweep());

// Waiting-time reminders and escalations. Each step instance is alerted once, so the sweep is safe to repeat.
every(config.slaSweepMinutes * MS_PER_MINUTE, () =>
  runExclusive(directPool, JOB_LOCK.slaSweep, () =>
    services.sla
      .sweep({ remindAfterHours: config.slaRemindHours, escalateAfterHours: config.slaEscalateHours })
      .then((r) => { if (r.reminded + r.escalated > 0) app.log.info(r, 'sla sweep'); })
      .catch((err: unknown) => app.log.error({ err }, 'sla sweep failed')),
  ),
);

// Return deadlines: one reminder as the date approaches, one notice once it passes. Each is claimed in
// deadline_alerts, so repeated runs never repeat a notice.
every(config.deadlineSweepMinutes * MS_PER_MINUTE, () =>
  runExclusive(directPool, JOB_LOCK.deadlineSweep, () =>
    services.deadlines
      .sweep()
      .then((r) => { if (r.reminded + r.overdue > 0) app.log.info(r, 'deadline sweep'); })
      .catch((err: unknown) => app.log.error({ err }, 'deadline sweep failed')),
  ),
);

// Outbound integration calls that are due: one attempt per call per pass, with backoff and a dead letter
// after the last attempt. The lock keeps two replicas from sending the same call twice.
every(60_000, () =>
  runExclusive(directPool, JOB_LOCK.integrationDispatch, async () => {
    // The configured endpoints first, then the papers a rule sends to a system of record: a paper that reached
    // the chosen status is queued, and each queued push is attempted once with the same backoff and dead letter.
    const endpoints = await services.integrations.dispatchDue();
    if (endpoints.sent + endpoints.failed + endpoints.dead > 0) app.log.info(endpoints, 'integration dispatch');
    const queued = await services.paperPush.queueDue();
    const pushes = await services.paperPush.dispatchDue();
    if (queued + pushes.sent + pushes.failed + pushes.dead > 0) app.log.info({ queuedForPush: queued, ...pushes }, 'paper push');
  }).catch((err: unknown) => app.log.error({ err }, 'integration dispatch failed')),
);

// The automation engine: one pass per tick, under one lock for the whole cluster. A pass takes back the
// steps a stopped process left, opens the slots the clock has reached, turns events into runs and runs
// the steps that are due. Nothing is held in memory, so a restart resumes where the rows say.
every(config.automation.tickMs, () =>
  runExclusive(directPool, JOB_LOCK.automationDispatch, async () => {
    try {
      await services.automationEvents.sweepDeadlines();
      await services.automationEvents.sweepSchedules();
      const r = await services.automationEngine.tick();
      if (r.expanded + r.executed + r.recovered + r.dead > 0) app.log.info(r, 'automation tick');
    } catch (err) {
      app.log.error({ err }, 'automation tick failed');
    }
  }),
);

// Expired sign-in sessions and idle login-attempt rows are deleted in batches; repeated runs are harmless.
every(config.retention.sweepMinutes * MS_PER_MINUTE, () =>
  runExclusive(directPool, JOB_LOCK.retentionPurge, () =>
    services.retention
      .purgeOnce()
      .then((r) => { if (r.refreshTokens + r.loginAttempts + r.idempotencyKeys > 0) app.log.info(r, 'retention purge'); })
      .catch((err: unknown) => app.log.error({ err }, 'retention purge failed')),
  ),
);

// Completed (approved) documents are filed into the archive with their attachments. Idempotent per document.
if (config.autoArchiveCompleted) {
  every(config.archiveSweepMinutes * MS_PER_MINUTE, () =>
    runExclusive(directPool, JOB_LOCK.autoArchive, () =>
      services.archive
        .autoFileCompleted(config.autoArchiveBatchSize)
        .then((n) => { if (n > 0) app.log.info({ filed: n }, 'auto archive'); })
        .catch((err: unknown) => app.log.error({ err }, 'auto archive failed')),
    ),
  );
}

// Outside-app push: drain the delivery outbox insertMany fills. Claiming is SKIP LOCKED
// under a lease and this lock keeps one replica dispatching, so a device is never
// notified twice for one notification. Unconfigured channels claim nothing.
every(config.push.tickMs, () =>
  runExclusive(directPool, JOB_LOCK.pushDispatch, () =>
    services.push
      .dispatchDue()
      .then((r) => {
        if (r.sent + r.failed + r.dead + r.expired + r.removedDevices > 0) app.log.info(r, 'push dispatch');
      })
      .catch((err: unknown) => app.log.error({ err }, 'push dispatch failed')),
  ),
);

// Recurring papers (#54): a due rule raises one fresh draft for its owner. The slot advances
// past missed cadences inside the sweep, so a restart never raises a backlog of copies.
every(15 * MS_PER_MINUTE, () =>
  runExclusive(directPool, JOB_LOCK.recurringPapers, () =>
    services.paperExtras
      .sweepRecurring()
      .then((r) => { if (r.created + r.paused > 0) app.log.info(r, 'recurring papers sweep'); })
      .catch((err: unknown) => app.log.error({ err }, 'recurring papers sweep failed')),
  ),
);

// Email-to-paper mailbox poller (#55): inert unless enabled+configured; lease/backoff in imap-schedule.ts.
scheduleImapPoller({ config: config.imap, poller: services.imapPoller, every, runAsSystem, log: app.log,
  withPollLease: (job) => runExclusive(directPool, JOB_LOCK.imapPoll, job) });
