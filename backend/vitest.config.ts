import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      include: ['src/**/*.ts'],
      // The process entry point is not a behaviour: it reads configuration, starts the server and
      // registers signal handlers. Leaving it in drags down a number that is supposed to mean
      // something. It is still proved to start - backend/tool/boot-check.mjs boots it against an
      // empty database in production mode and waits for /api/v1/health - so the exclusion hides
      // nothing, it just stops counting startup wiring as untested product logic.
      exclude: ['src/main.ts'],
      // Initial floors, set just below the first measured baseline
      // (2026-12-06: lines 93.5, statements 89.14, functions 91.38,
      // branches 77.29). See docs/COVERAGE.md — raise as coverage grows.
      thresholds: { lines: 90, statements: 85, functions: 88, branches: 73 },
    },
  },
});
