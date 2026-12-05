import { defineConfig } from 'vitest/config';

/** Load measurements. Run with `npm run test:load`; never part of the normal suite. */
export default defineConfig({
  test: { environment: 'node', include: ['test/load/**/*.perf.ts'], testTimeout: 3_600_000, hookTimeout: 3_600_000, fileParallelism: false },
});
