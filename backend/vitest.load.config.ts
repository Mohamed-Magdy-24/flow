import { defineConfig } from 'vitest/config';

/** Load measurements. Run with `npm run test:load`; never part of the normal suite. The soak test has its own config (vitest.soak.config.ts) and is excluded here so `test:load` stays a minutes-long run. */
export default defineConfig({
  test: { environment: 'node', include: ['test/load/load.perf.ts'], testTimeout: 3_600_000, hookTimeout: 3_600_000, fileParallelism: false },
});
