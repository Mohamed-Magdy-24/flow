# Load-test SLO budgets

`npm run test:load` (backend) seeds production-like scale (default 20,000 users /
200,000 documents) against embedded Postgres, measures the hot endpoints, and then
**asserts** the budgets below in a final gate test. Any breach makes the run fail
with a non-zero exit code; meeting all budgets exits zero.

| Signal | Budget |
| --- | --- |
| p95 `GET /notifications` | ≤ 500 ms |
| p95 `GET /documents`, `GET /inbox` | ≤ 750 ms |
| p95 `GET /dashboards/summary` | ≤ 1000 ms |
| p95 any other measured read | ≤ 1000 ms |
| p95 `POST /auth/login` (argon2id-bound) | ≤ 1500 ms |
| Error rate, timed rounds (unexpected status) | 0% |
| Error rate, concurrent batch phases | ≤ 1% |
| Throughput floor, create document @ concurrency 50 | ≥ 5 req/s |
| Throughput floor, list documents @ concurrency 50 | ≥ 20 req/s |

These are starting budgets derived from what the harness measures on CI-class
hardware; tighten them once a recorded baseline exists.

Environment overrides: `LOAD_SLO_MAX_P95_MS` (caps every p95 budget — set to `1`
to prove the gate fails), `LOAD_SLO_MAX_ERROR_RATE`, `LOAD_SLO_MAX_BATCH_ERROR_RATE`,
`LOAD_SLO_MIN_CREATE_RPS`, `LOAD_SLO_MIN_LIST_RPS`. Scale knobs: `LOAD_USERS`,
`LOAD_DOCS`, `LOAD_ROUNDS`. Canonical definitions live in
`backend/test/load/load.perf.ts`.

## Endurance / soak

The soak test (`npm run test:soak`, `backend/test/load/soak.perf.ts`) sustains
the same budgets over a 15-minute run (default) across the hot flows — hot reads,
document create/list, approvals, attachments — while sampling heap/RSS and the
DB pool. It fails on an SLO breach, on sustained memory growth, or on pool
pressure. CI runs a 5-minute gate of the same test on every PR and push to main
(job `soak` in `.github/workflows/ci.yml`). Recorded baseline:
`docs/SOAK_BASELINE.md`.
