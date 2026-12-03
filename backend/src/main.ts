import { loadConfig } from './config/env.js';
import { composeServices } from './composition.js';
import { createPool } from './infrastructure/db/pool.js';
import { buildApp } from './interfaces/http/app.js';

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const app = await buildApp(composeServices(pool, config), true);

const shutdown = async (signal: string): Promise<void> => {
  app.log.info({ signal }, 'shutting down');
  await app.close();
  await pool.end();
  process.exit(0);
};
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

await app.listen({ port: config.port, host: '0.0.0.0' });
