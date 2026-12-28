import { loadDotEnv } from '../../config/load-dotenv.js';
import { loadConfig } from '../../config/env.js';
import { createPool } from './pool.js';
import { seedReference } from './seed.js';
import { seedDemo } from './seed-demo.js';
import { seedDemoConfiguration } from './demo-configuration.js';
import { runAsSystem } from '../../shared/tenant-context.js';

// The command line tools read the same .env the server does, so a documented local run works as written.
loadDotEnv();

const required = (name: string): string => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
};

const config = loadConfig();
const pool = createPool(config.databaseUrl);

await seedReference(pool);
if (process.env.SEED_DEMO === 'true' && config.nodeEnv === 'production') {
  // Delivery is clean: demonstration accounts, factories and papers never reach a
  // production database, even if the flag is set by mistake.
  throw new Error('SEED_DEMO is refused in production: demo data is for development and tests only');
}
if (process.env.SEED_DEMO === 'true') {
  // Named bootstrap caller: seeding is cross-site and has no principal.
  await runAsSystem(async () => {
    await seedDemoConfiguration(pool);
    await seedDemo(pool, required('SEED_DEMO_PASSWORD'), required('SEED_EMAIL_DOMAIN'));
  });
  console.log('Reference data, demonstration document types and demo accounts seeded (development and tests only)');
} else {
  console.log('Reference data seeded. No account and no factory is created: open the sign-up page and register the Administrator with the one-time setup code printed in the api container logs.');
}
await pool.end();
