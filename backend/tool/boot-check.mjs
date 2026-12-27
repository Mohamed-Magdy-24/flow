// Does a fresh install actually start?
//
// A tree can pass every test and still refuse to boot: a capability missing from the catalog while a
// rule names it, a migration that runs clean and leaves a trigger that fires on the first insert, a
// config value that is required and unset. Every one of those is invisible to the suite and fatal on
// the machine a person installs on, so this runs the whole path the way an install does - empty
// database, every migration, the server as it really starts - and asks it one question.
//
//   node tool/boot-check.mjs
//
// Exit code 0 means the server came up and answered. Anything else prints why.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';

const PORT = Number(process.env.BOOT_CHECK_DB_PORT ?? 55499);
const API_PORT = Number(process.env.BOOT_CHECK_API_PORT ?? 4599);
const dir = mkdtempSync(join(tmpdir(), 'flow-boot-'));
const log = (line) => console.log(`[boot-check] ${line}`);
const fail = (message) => { console.error(`[boot-check] FAILED: ${message}`); process.exitCode = 1; };

let db;
let api;
try {
  db = new EmbeddedPostgres({
    databaseDir: join(dir, 'data'), user: 'flow', password: 'flow-boot', port: PORT,
    persistent: false, onLog: () => {}, onError: () => {},
  });
  log('starting an empty database');
  await db.initialise();
  await db.start();

  const databaseUrl = `postgres://flow:flow-boot@127.0.0.1:${PORT}/postgres`;
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(API_PORT),
    HOST: '127.0.0.1',
    DATABASE_URL: databaseUrl,
    // A real install generates one; a placeholder is refused in production on purpose.
    JWT_ACCESS_SECRET: randomBytes(32).toString('hex'),
    JWT_ACCESS_TTL_SECONDS: '900',
    REFRESH_TTL_DAYS: '30',
    CORS_ORIGINS: 'http://127.0.0.1:5173',
    PAGE_SIZE_DEFAULT: '25',
    PAGE_SIZE_MAX: '100',
    ATTACHMENTS_DIR: join(dir, 'attachments'),
    ATTACHMENT_MAX_BYTES: '10485760',
    CHAT_EDIT_MINUTES: '5',
    COOKIE_SECURE: 'false',
    LOG_LEVEL: 'warn',
    RATE_LIMIT_PER_MINUTE: '100000',
    LOGIN_RATE_LIMIT_PER_MINUTE: '100000',
  };

  log('applying every migration to it');
  await new Promise((resolve, reject) => {
    const p = spawn('npx', ['tsx', 'src/infrastructure/db/migrate-cli.ts'], { cwd: process.cwd(), env, stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`migrations exited ${code}`))));
  });

  // A real install runs the API as flow_app (migration 102), never as the owner:
  // main.ts refuses an owner/superuser runtime in production. Set the runtime
  // password the way ops/db-init does on a fresh volume, then boot as flow_app.
  const owner = new pg.Client({ connectionString: databaseUrl });
  await owner.connect();
  await owner.query("ALTER ROLE flow_app WITH LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD 'flow-app-boot'");
  await owner.end();
  env.DATABASE_URL = `postgres://flow_app:flow-app-boot@127.0.0.1:${PORT}/postgres`;

  log('starting the server the way an install starts it');
  let output = '';
  api = spawn('npx', ['tsx', 'src/main.ts'], { cwd: process.cwd(), env, stdio: ['ignore', 'pipe', 'pipe'] });
  api.stdout.on('data', (d) => (output += d));
  api.stderr.on('data', (d) => (output += d));
  const exited = new Promise((resolve) => api.on('exit', (code) => resolve(code)));

  const url = `http://127.0.0.1:${API_PORT}/api/v1/health`;
  let answered = false;
  for (let i = 0; i < 60 && !answered; i += 1) {
    const code = await Promise.race([exited, new Promise((r) => setTimeout(() => r(undefined), 0))]);
    if (code !== undefined) break;
    try {
      const res = await fetch(url);
      if (res.ok) answered = true;
      else if (res.status < 500) answered = true;
    } catch {
      // not listening yet
    }
    if (!answered) await new Promise((r) => setTimeout(r, 500));
  }

  if (!answered) {
    fail(`the server did not answer on ${url}\n${output.slice(-2000)}`);
  } else {
    log(`the server is up and answered ${url}`);
  }
} catch (e) {
  fail(e instanceof Error ? e.message : String(e));
} finally {
  api?.kill('SIGKILL');
  await db?.stop().catch(() => {});
  rmSync(dir, { recursive: true, force: true });
}
