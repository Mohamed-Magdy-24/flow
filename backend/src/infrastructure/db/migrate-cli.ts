import { loadDotEnv } from '../../config/load-dotenv.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../../config/env.js';
import { createPool } from './pool.js';
import { runMigrations } from './migrate.js';
import { seedReference } from './seed.js';

// The command line tools read the same .env the server does, so a documented local run works as written.
loadDotEnv();

export const MIGRATIONS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../migrations');

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const applied = await runMigrations(pool, MIGRATIONS_DIR);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date');
// Reference data (roles, workflows, document types) is idempotent and part of every deploy, so a
// fresh database is fully usable after this command without any seed step.
await seedReference(pool);
console.log('Reference data is up to date');
await pool.end();
