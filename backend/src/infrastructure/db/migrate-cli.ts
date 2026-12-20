import { loadDotEnv } from '../../config/load-dotenv.js';
import { loadConfig } from '../../config/env.js';
import { createPool } from './pool.js';
import { MIGRATIONS_DIR, runMigrations } from './migrate.js';
import { seedReference } from './seed.js';

// The command line tools read the same .env the server does, so a documented local run works as written.
loadDotEnv();

const config = loadConfig();
// Migrations hold a session advisory lock and may build indexes: always direct, never through a transaction pooler.
const pool = createPool(config.databaseDirectUrl);
const applied = await runMigrations(pool, MIGRATIONS_DIR);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date');
// Reference data (roles, workflows, document types) is idempotent and part of every deploy, so a
// fresh database is fully usable after this command without any seed step.
await seedReference(pool);
console.log('Reference data is up to date');
await pool.end();
