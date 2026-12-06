# Code coverage

Every package produces a coverage report with the commands below — the same
commands CI runs. Reports land in each package's `coverage/` directory
(git-ignored): a console table, an HTML report, and `coverage-summary.json`
for tooling.

| Package | Command | First measured baseline (2026-12-06) | Enforced floor |
| --- | --- | --- | --- |
| backend | `cd backend && npm run test:coverage` | lines 93.5% · statements 89.14% · functions 91.38% · branches 77.29% | lines 90 · statements 85 · functions 88 · branches 73 |
| web | `cd web && npm run test:coverage` | lines 11.28% · statements 10.86% · functions 9.7% · branches 10.03% | lines 10 · statements 9 · functions 8 · branches 9 |
| mobile | `mobile/tool/coverage.sh` | not yet measured — the first CI run records the baseline | report-only until the baseline exists |

## How the floors work

- Backend and web use Vitest with `@vitest/coverage-v8`. The floors live in
  `coverage.thresholds` in `backend/vitest.config.ts` and
  `web/vite.config.ts`; a coverage run that drops below any floor exits
  non-zero, so CI goes red on a regression.
- Floors are a ratchet, set just below the first measured baseline (backend:
  99 test files, 609 passed / 1 skipped; web: 9 test files, 53 passed).
  Raise a floor whenever coverage grows; never lower one to make a run pass.
- Web coverage is low because the feature folders have almost no tests yet;
  the floor exists to stop it getting worse while feature tests are added.
- Mobile: `flutter test --coverage` writes `coverage/lcov.info`.
  `mobile/tool/coverage.sh` runs it, prints the line-coverage percentage, and
  enforces a floor passed as its argument (or `MIN_COVERAGE`). No floor is
  enforced yet — inventing one before the first measurement would be a guess.
  Once the CI step below records the baseline, fix the floor here and pass it
  to the script in CI.

## CI wiring

CI is expected to run, per package: `npm run test:coverage` (backend, web)
and `mobile/tool/coverage.sh` (mobile), uploading each `coverage/` directory
as a build artifact. The `ci.yml` steps are a separate wiring change — the
GitHub connector cannot edit `.github/workflows/`, so they are added through
the web UI. Until those steps land, the thresholds above are enforced by
every local `test:coverage` run.
