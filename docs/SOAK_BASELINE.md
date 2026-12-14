# Soak-test baseline

Endurance (soak) baseline for the backend, recorded from the canonical run of
`npm run test:soak` (issue #47, L2). The soak sustains load over the hot flows
for a documented duration and fails on memory degradation or an SLO breach; the
budgets it enforces are the same as in `LOAD_SLO.md`.

## How to run

```sh
cd backend
npm run test:soak            # canonical: 15 minutes, 4 workers, 20,000 seeded docs
```

Knobs (environment): `SOAK_MINUTES` (default 15; 15–30 per #47), `SOAK_WORKERS`
(default 4), `SOAK_SAMPLE_SECONDS` (default 10), `SOAK_DOCS` (default 20000),
`SOAK_MAX_P95_MS` (caps every p95 budget — set to `1` to prove the gate fails),
`SOAK_MAX_RETAINED_MB` (default 20), `SOAK_LEAK_MB` (deliberate-breach proof: retains
that many megabytes after the load stops, so the retention gate must fail),
`SOAK_MAX_POOL_WAITING_FRACTION` (default 0.05), `SOAK_WARMUP_SECONDS` (default 60,
load run before the measured window so the opening floor is read after JIT and
allocator ramp-up). `SOAK_MAX_HEAP_GROWTH_MB_PER_MIN` (default 1) and
`SOAK_MAX_RSS_GROWTH_MB_PER_MIN` (default 2) are still printed, as information.

CI runs the same test as a 5-minute gate on every PR and push to main (job `soak`
in `.github/workflows/ci.yml`); the canonical 15-minute run is local / on demand
and its numbers are recorded below.

Sandbox note: in this dev sandbox `/tmp` is a 512 MB tmpfs, so the
embedded-Postgres data directory must live on disk-backed storage
(`TMPDIR=$HOME/tmp-pg npm run test:soak`), and the attachment flow writes to
`FLOW_TEST_ATTACHMENTS_DIR` (default `/tmp/flow-test-attachments` — point it at
a writable directory if that path is owned by another user). CI runners are
unaffected (their `/tmp` is disk-backed).

## Gates

| Signal | Budget |
| --- | --- |
| p95 per hot-flow operation | Same budgets as `LOAD_SLO.md` (notifications ≤ 500 ms, documents/inbox ≤ 750 ms, dashboards ≤ 1000 ms, anything else ≤ 1000 ms) |
| Error rate, reads | 0% unexpected statuses |
| Error rate, writes (create / approve chain / attachment flow) | ≤ 1% |
| Heap retained after a forced collection (quiesced floor, closing minus opening) | ≤ +20 MB (`SOAK_MAX_RETAINED_MB`) |
| Heap / RSS growth slope | Printed as information, not gated: over a fixed window it tracks how many operations the run got through, not what the process kept |
| DB pool waiting | Clients waiting in ≤ 5% of samples |

A breach needs both a sustained upward slope and material growth: the heap
sawtooths with GC, so a short-window slope alone is noise, not a leak.

## Baseline — canonical 15-minute run, 2026-12-06

Run: `TMPDIR=$HOME/tmp-pg FLOW_TEST_ATTACHMENTS_DIR=$HOME/tmp-pg/flow-attachments npm run test:soak`
(defaults: 15 min, 4 workers, 20,000 seeded documents, 10 s sampling).
Hardware: this dev sandbox (shared 1.5 CPU VM, embedded Postgres). Result: **PASS, exit 0**.

| Operation | n | p50 | p95 | p99 | Errors |
| --- | --- | --- | --- | --- | --- |
| GET /documents (employee, mine) | 11,298 | 9.0 ms | 38.2 ms | 59.5 ms | 0 |
| GET /documents scope=visible (cfo) | 11,299 | 9.7 ms | 45.0 ms | 62.4 ms | 0 |
| GET /inbox (cfo) | 11,299 | 13.1 ms | 52.4 ms | 69.3 ms | 0 |
| GET /dashboards/summary (cfo) | 5,651 | 2.0 ms | 4.6 ms | 40.0 ms | 0 |
| GET /documents/:id (employee) | 5,649 | 6.0 ms | 34.0 ms | 61.8 ms | 0 |
| GET /notifications (employee) | 5,651 | 88.4 ms | 158.3 ms | 188.6 ms | 0 |
| POST /documents (create) | 5,650 | 49.7 ms | 101.0 ms | 130.1 ms | 0 |
| approve chain (create+submit+approve) | 5,651 | 182.0 ms | 283.7 ms | 350.7 ms | 0 |
| attachment flow (upload+list+download) | 5,649 | 186.4 ms | 290.0 ms | 356.2 ms | 0 |

Totals: **67,797 ops, 0 unexpected statuses, 75.3 ops/s** over 15.0 min. Seed:
20,000 documents in 3.4 s.

Memory / pool (91 samples, 85 post-warm-up): heap 33 → 35 MB, slope
−2.63 MB/min, half-mean −25.3 MB; RSS 110 → 250 MB, slope −5.53 MB/min,
half-mean −43.8 MB — no sustained growth, both gates OK. (Endpoints rise while
slopes are negative: the heap sawtooths with GC; the slope + half-mean rule is
what distinguishes that from a leak.) Pool: max total 9 of 20, clients waiting
in 0/91 samples.

Gate-failure proof (same day): `SOAK_MAX_P95_MS=1` on a 1-minute run fails every
p95 budget and exits 1, so the gate is live, not vacuous.

## Baseline — 5-minute CI gate

The CI `soak` job runs the same code path for 5 minutes. Its numbers are
expected to be noisier (shorter window, shared runners); the gate thresholds
are the same.
