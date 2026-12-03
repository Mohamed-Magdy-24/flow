import { loadConfig } from '../../config/env.js';
import { createPool } from './pool.js';
import { seedBootstrap, seedReference } from './seed.js';
import { seedDemo } from './seed-demo.js';

const required = (name: string): string => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
};

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const password = required('SEED_BOOTSTRAP_PASSWORD');

await seedReference(pool);
if (process.env.SEED_DEMO === 'true') {
  await seedDemo(pool, password, required('SEED_EMAIL_DOMAIN'));
  console.log('Reference data and demo accounts seeded');
} else {
  await seedBootstrap(pool, { email: required('SEED_BOOTSTRAP_EMAIL'), password, fullName: required('SEED_BOOTSTRAP_NAME') });
  console.log('Reference data and bootstrap CFO seeded');
}
await pool.end();
