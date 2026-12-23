import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Anti-clone: production bundle ships no source maps, comments or debug calls.
  build: { sourcemap: false },
  server: { port: 5173 },
  test: {
    environment: 'jsdom',
    // Only the token/component sheets a guard test reads as text; every other stylesheet
    // stays unprocessed so component tests do not pay for CSS they never assert on.
    css: { include: [/design-system\/tokens\/.*\.css/, /Skeleton\.css/] },
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    env: { VITE_API_URL: 'http://api.test/api/v1' },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test-setup.ts'],
      // Initial floors, set just below the first measured baseline
      // (2026-12-06, main incl. the L3 feature tests: lines 11.28,
      // statements 10.86, functions 9.7, branches 10.03).
      // See docs/COVERAGE.md — raise as feature tests land.
      thresholds: { lines: 10, statements: 9, functions: 8, branches: 9 },
    },
  },
});
