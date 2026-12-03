import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../../config/env.js';
import { createPool } from './pool.js';
import { runMigrations } from './migrate.js';

export const MIGRATIONS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../migrations');

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const applied = await runMigrations(pool, MIGRATIONS_DIR);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date');
await pool.end();
