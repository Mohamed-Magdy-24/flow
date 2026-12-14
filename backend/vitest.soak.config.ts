import { defineConfig } from 'vitest/config';

/**
 * Endurance / soak measurements. Run with `npm run test:soak`; never part of the normal suite.
 *
 * `--expose-gc` is here because the gate reads retention: it stops the load, forces a collection and
 * reads the heap again at both ends of the measured window. Without the collector the closing read is
 * just working set, so the run fails loudly rather than passing on an unmeasured number.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/load/soak.perf.ts'],
    testTimeout: 3_600_000,
    hookTimeout: 3_600_000,
    fileParallelism: false,
    pool: 'forks',
    poolOptions: { forks: { singleFork: true, execArgv: ['--expose-gc'] } },
  },
});
