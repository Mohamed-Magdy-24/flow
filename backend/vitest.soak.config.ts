import { defineConfig } from 'vitest/config';

/** Endurance / soak measurements. Run with `npm run test:soak`; never part of the normal suite. */
export default defineConfig({
  test: { environment: 'node', include: ['test/load/soak.perf.ts'], testTimeout: 3_600_000, hookTimeout: 3_600_000, fileParallelism: false },
});
