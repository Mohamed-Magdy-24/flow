# Scaling Flow: measured baseline, bottlenecks, and the path to ~1M users

This document answers one question honestly: what would it take for Flow to
serve on the order of a million users, what breaks first on the way there, and
what has actually been measured. It is a plan with numbers, not a claim. Flow
today is a single-host deployment (see `DEPLOYMENT.md`) and nothing in this
document changes that until the stages below are built and load-tested.

## First, define the target

"1M users" and "1M requests per second" are different problems by roughly
three orders of magnitude, and conflating them produces fantasy architecture.

| Target | What it means in traffic | Verdict |
| --- | --- | --- |
| 1M registered users | Accounts exist; most are idle on any given day | Easy. Storage and indexes, not throughput |
| 1M daily active users | Peak hour maybe 100–200k people online at once; a person approving papers issues roughly one API request every 5–10 s while active, so ~10–40k req/s at peak | Hard but conventional: stateless replicas, pooled Postgres, Redis, object storage, CDN (stages 1–4 below) |
| 1M concurrent active users | ~100–200k req/s sustained, plus a websocket per person | A different system: sharded data, regional cells, a dedicated realtime tier. Postgres remains viable per shard, not as one primary |
| 1M req/s | CDN/edge territory; no approval workflow generates this from humans | Not a sane target for this product. Only static assets should ever see it, via a CDN |

The realistic reading of the goal — and the one this plan is built for — is
**1M registered users with a six-figure peak of concurrent actives**. Every
stage below is sized against the measured baseline, not against hope.

## Measured baseline (2026-12-15)

Run: `npm run test:load` at default scale — 20,000 seeded users, 200,000
documents (seeded in 55.0 s), 20 timed rounds per endpoint, concurrency
phases at 1/10/50. Result: **SLO gate PASS, exit 0**, zero unexpected
statuses. Box: shared VM (4 vCPU visible, ~1.5 CPU cell budget, 7.8 GiB
RAM, AMD EPYC host), Node 24, embedded Postgres on the same box, run
serialized against other work on the machine.

| Operation | p50 | p95 | max |
| --- | --- | --- | --- |
| GET /documents (employee, mine) | 17.0 ms | 140.2 ms | 140.2 ms |
| GET /documents scope=visible (cfo) | 22.1 ms | 118.2 ms | 118.2 ms |
| GET /documents scope=visible page 500 (cfo) | 17.1 ms | 35.4 ms | 35.4 ms |
| GET /documents q=supplier 77 (cfo) | 74.6 ms | 228.8 ms | 228.8 ms |
| GET /documents status=APPROVED (cfo) | 28.4 ms | 47.0 ms | 47.0 ms |
| GET /inbox (cfo) | 106.9 ms | 589.8 ms | 589.8 ms |
| GET /inbox (accounts admin) | 129.9 ms | 156.0 ms | 156.0 ms |
| GET /dashboards/summary (cfo) | 9.8 ms | 852.4 ms | 852.4 ms |
| GET /notifications (employee) | 12.5 ms | 21.3 ms | 21.3 ms |
| POST /auth/login (wrong password, argon2id) | 83.3 ms | 197.3 ms | 197.3 ms |

| Concurrent phase | Result |
| --- | --- |
| Create document, concurrency 1 / 10 / 50 | 29 / 41 / 38 req/s, 100/100 ok each |
| List documents scope=visible, concurrency 10 / 50 | 60 / 66 req/s, 200/200 ok each |

Reading the two slowest rows: the dashboard p95 *is* the first, uncached
computation (852 ms for six aggregates over 200k documents); the p50 is the
cache answering. The cfo inbox is the slowest steady-state read (p50
107 ms) — it evaluates role/site/delegation visibility over every
in-review paper, and it is the query to watch as document volume grows.
Text search (`q=`) is next at p50 75 ms despite the trigram indexes.


How to read these numbers, and their limits:

- The harness (`backend/test/load/load.perf.ts`, `npm run test:load`) calls the
  Fastify app **in-process** (`app.inject`): no network, no TLS, no nginx, no
  JSON-over-the-wire cost. Real HTTP numbers will be worse.
- Postgres is the embedded test instance on the **same box** as the API, with
  default configuration. In production the database gets its own host and
  tuning; here they compete for the same cores.
- Seeded data is production-*shaped*, not production: one document type, one
  workflow step, summaries from a template, no attachments on the hot paths,
  and the measured users are a handful of accounts, so caches are warm and
  authorization scopes are simple.
- Sequential p50/p95 rounds measure latency, not capacity. The concurrency
  phases (batches of 1/10/50) are the only throughput signal, and they are
  short (100–200 requests).
- The earlier 15-minute soak baseline (`docs/SOAK_BASELINE.md`, 2026-12-06,
  20k documents, 4 workers, 75.3 ops/s mixed, zero errors, no memory growth,
  pool never waiting) is the endurance reference. The run above is the
  larger-seed latency/throughput reference.

What the baseline does establish: on a small shared box, the hot reads are
single-digit-to-tens of milliseconds at 200k documents, the SLO budgets in
`docs/LOAD_SLO.md` hold with wide margin, and nothing in the read paths is
algorithmically broken (no missing-index table scans on the hot paths — see
the audit notes below). The gap to 1M users is therefore mostly **deployment
topology and shared-state removal**, not query rescue.

## What is already built for scale

Credit where due; these are in the code today and the plan leans on them:

- **Stateless API processes.** Auth is a JWT; the only per-request server state
  is read from Postgres. A replica can be added behind a load balancer without
  sticky sessions for HTTP (websockets and rate limits are the exceptions,
  below).
- **Cluster-safe scheduled jobs.** Every periodic job (SLA sweep, deadlines,
  retention, auto-archive, integration dispatch, automation) runs under a
  Postgres advisory lock (`infrastructure/db/job-lock.ts`), so replicas do not
  double-run them.
- **Realtime fan-out through Postgres.** Notification inserts `pg_notify` on
  commit; each replica holds one `LISTEN` connection and pushes to its own
  sockets (`infrastructure/realtime/`). No replica needs to know about the
  others.
- **Bounded list costs.** Document/inbox lists count matches only up to
  `LIST_TOTAL_CAP` (default 10,000), fetch the page of ids first, then load
  display columns for just those rows. Search text uses trigram indexes
  (migration 012); hot-path composite indexes exist (migrations 030, 034, 052).
- **Dashboard single-flight cache.** Concurrent requests for one scope share
  one computation; results cache for five minutes (but see invalidation,
  below).
- **Backpressure where it matters.** Statement timeout (30 s), body limit
  (1 MiB), bounded extraction queue, bounded archive-import concurrency,
  rate limits per account (per address for sign-in), login lockout, argon2id at OWASP cost.
- **Immutable static assets.** nginx serves `/assets/` with a one-year
  immutable cache header — CDN-ready as-is.

## What breaks first, in order

Ranked by the load at which each one bites, not by how interesting it is.

### 1. Per-address rate limits vs. NAT (fixed for authenticated traffic)

The API allows 300 requests/minute (`RATE_LIMIT_PER_MINUTE`) and nginx allows
50 req/s per address. Authenticated requests now count against the account,
not the address (`interfaces/http/rate-limit-key.ts`): the access token is
verified before its subject becomes the key, so a factory behind one NAT
egress address no longer shares one 5 req/s budget across everyone, and one
account's burst cannot starve its colleagues. Unauthenticated traffic keeps
the address key, and the credential routes pin it deliberately -- their limit
slows guessing from one source. That leaves the sign-in rush as the known
remainder: `LOGIN_RATE_LIMIT_PER_MINUTE` per address can still bite a whole
factory signing in at once, which is why the shipped example sets it to 60;
raising it trades guessing resistance for headroom, and the per-account login
lockout in Postgres is the second line either way. Counters move to shared
Redis with `REDIS_URL`, so the limit is global across replicas instead of
per-process.

### 2. One host, one Postgres, local disk (the deployment ceiling)

`docker-compose.yml` is one `api`, one `db`, attachments on a local volume,
and the integration-secret key in a local file. The API cannot be replicated
as-is: a second replica would not see the first replica's attachments or key
file. Fix order: object storage (S3-compatible) for attachments with signed
download URLs, secret key from a secret manager/environment, then replicas
become trivial.

### 3. Connection math (bites at ~4 replicas)

Each replica opens a pool of 20 (`DB_POOL_MAX`); stock Postgres allows 100
connections total. Four replicas plus migrations, the realtime `LISTEN`
connection per replica, and admin access exhaust it. Raising
`max_connections` trades memory per backend and makes Postgres scheduling
worse; the correct answer is PgBouncer in transaction mode in front of
Postgres, with two caveats specific to this codebase:

- Session-level advisory locks (`job-lock.ts`) and `LISTEN`/`NOTIFY` do not
  survive transaction pooling. Those connections must bypass PgBouncer (a
  small direct pool) or use session mode on a separate PgBouncer pool.
- node-postgres uses unnamed statements by default, which transaction pooling
  handles; introducing named prepared statements would need
  `max_prepared_statements` on PgBouncer ≥ 1.21.

Pool sizing rule once PgBouncer exists: app-side pools can stay at 20–50 per
replica (they queue cheaply in PgBouncer), while server-side connections stay
near `2 × cores + spindles` for the database host. Also note the app pool now
fails fast when no connection is available within `DB_CONNECT_TIMEOUT_MS`
(default 10 s) instead of queueing a request forever — unbounded queueing is
what turns overload into cascading latency.

### 4. Per-request authorization reads

Every authenticated request does three sequential database reads before the
handler runs: token revocation check, principal load (roles/sites/departments
in one query), and access-rules load (`auth-hooks.ts`, `user-repository.ts`).
Each is indexed and cheap, but at 20k req/s that is 60k extra queries/s of
pure overhead and three round trips of latency on every call. Fix, in order
of preference: (a) merge revocation + principal into one query; (b) cache the
principal + rules in Redis with a short TTL (30–60 s) and explicit
invalidation on role/rule change; (c) embed roles/sites in the access token
and keep only the revocation check — with the security trade-off that role
changes wait for token expiry, which must be a product decision, not an
accident.

### 5. Dashboard cache invalidation

Summaries cache for five minutes per scope, but **any** non-GET request
clears the whole cache (`app.ts` onResponse hook) — deliberately, so a person
never sees pre-submission numbers. Under real write load the cache therefore
almost never hits, and every dashboard view runs six aggregate queries, several
unbounded by date, over the full documents table. The cache is also
per-process, so replicas disagree. Fix: stale-while-revalidate with a short
TTL (seconds, not minutes) in Redis, or precomputed rollup tables updated by
the write path / a periodic job. The freshness requirement is "my own
submission shows up", which a per-user write-version check satisfies without
global invalidation.

### 6. Automation engine throughput

The engine ticks every 5 s, takes a batch of 10 events and 10 ready steps,
and executes steps **sequentially** under one cluster-wide lock
(`automation-engine.ts`, `main.ts`). Default ceiling: ~2 steps/s, and a
single slow HTTP step (10 s timeout) stalls the whole tick; ticks that overrun
are skipped, so throughput collapses exactly when integrations are slow.
Raising `AUTOMATION_BATCH`/`AUTOMATION_TICK_MS` (max 200/1 s) buys headroom
but not parallelism. The design already supports the fix — steps are claimed
with leases and idempotency keys — so: execute claimed steps with a bounded
worker pool, drop the cluster-wide lock in favour of the per-step claim, and
run the engine as its own worker deployment scaled independently of the API.
Same treatment for integration dispatch, paper push, ETA submission, PDF
printing (headless Chromium per print, in the API process today) and text
extraction: all belong in workers, not in request-serving processes.

### 7. Notifications read cost

`GET /notifications` was the slowest hot read in the soak baseline (p50
88 ms vs ~9 ms for document lists): the visibility predicate ran two
`EXISTS` subqueries per notification row, plus an exact `count(*) OVER ()`
over the user's whole history, plus a second query for the unread count
repeating the predicate. The scope is now computed once per request and both
counts come from one query. What remains: the exact total still scans the
user's visible history, so very old accounts with huge notification backlogs
pay linearly. Fix when it matters: cap the total like document lists
(`LIST_TOTAL_CAP` pattern) and/or partition notifications by month with a
retention policy.

### 8. In-process state that assumes one replica

- Rate-limit counters (item 1).
- Websocket tickets (`realtime/tickets.ts`): a ticket minted on replica A is
  unknown to replica B. Needs Redis or signed stateless tickets.
- Dashboard cache (item 5).
- Extraction/archive-import concurrency slots: per-process limits multiply
  with replicas; move to the worker tier where the limit is explicit.
- Login lockout counters are in Postgres (good) but add write contention on
  hot rows during a credential-stuffing attack; Redis counters with Postgres
  as the record is the usual split.

### 9. Write-path serialization points

- Document numbering increments one counter row per (type, site, year) inside
  the submit transaction: correct and gapless, but submits for the same type
  and site serialize on that row. Fine at human pace; a bulk-import or API
  integration submitting thousands of papers would queue. Options: accept
  gaps and use a sequence, or shard counters — both are product decisions
  (gapless numbering is usually an audit requirement).
- Document transitions lock the document row (`SELECT … FOR UPDATE`): correct,
  and contention is per-paper, so it scales with distinct papers.
- Argon2id login (19 MiB, t=2) is deliberately expensive: a login storm is a
  CPU denial-of-service vector. Put a semaphore in front of password
  verification and scale auth separately if sign-in peaks dominate.

### 10. Pagination and search shape

Lists use `LIMIT/OFFSET`: page 500 costs a scan of the 12,500 rows before it
(measured in the harness). Acceptable for UI paging; an API consumer walking
the whole table should get cursor (keyset) pagination on `(updated_at, id)`,
which the existing indexes already support. `sort=waiting` orders by a
per-row lookup and reads every match — it needs a denormalized
`step_assigned_at` column on documents (maintained on transition) to use an
index. `q=` substring search rides the trigram indexes and is fine until
summaries grow long; then it wants a real search index, not `ILIKE`.

### 11. Realtime at connection scale

One websocket per user per tab: 100k concurrent sockets is a memory and
file-descriptor problem per replica (tune `ulimits`, heartbeat cost is
linear), and every notification `NOTIFY` is delivered to **every** replica's
listener, most of which have no socket for that user. That is fine to tens of
thousands of sockets; beyond that, shard the fan-out (Redis pub/sub channels
per user shard, or a dedicated realtime gateway) and make the resync-on-
reconnect behaviour jittered so a listener drop does not stampede every
client into refetching at once. Polling adds a floor under all of this:
the web client polls DM lists every 15 s, an open DM thread every 5 s and
the auth profile every 30 s, so an idle-but-open tab still costs ~0.1
req/s — 100k open tabs is 10k req/s of background traffic before anyone
clicks anything. Those polls should ride the websocket invalidation that
already exists.

### 12. Operational scaling limits

- Migrations use plain `CREATE INDEX` (see migration 034's own warning):
  index builds on a large documents table block writes. At scale, migrations
  need `CREATE INDEX CONCURRENTLY` outside a transaction, which the current
  runner must learn to allow per-migration.
- No `pg_stat_statements`, no query/latency metrics export, health endpoint is
  a constant `ok` (no database check). You cannot scale what you cannot see:
  metrics, tracing, and a readiness probe that checks Postgres + PgBouncer
  come before replica count.
- Backups/restore, PITR, and failover are single-host concerns today; a
  primary/replica pair with automated failover is stage-3 work, and restore
  drills matter more than backup existence.

## Target architecture

```text
                         ┌──────────── CDN ────────────┐
                         │  web assets (immutable),     │
                         │  attachment downloads        │
                         └──────────────┬───────────────┘
                                        │
   clients ──► load balancer ──► nginx/web (static)     │
                    │                                   │
                    ├──► api replica × N (stateless)    │
                    │        │        │         │       │
                    │        │        │         └──► Redis
                    │        │        │              rate limits, principal/
                    │        │        │              dashboard cache, ws tickets
                    │        │        └────────────► object storage (S3)
                    │        │                       attachments, archive zips
                    │        ▼
                    │     PgBouncer (transaction mode)
                    │        │
                    │        ▼
                    │     Postgres primary ──► read replica(s)
                    │        ▲                      dashboards, search,
                    │        │                      lag-tolerant lists
                    └──► worker tier × M
                             automation, integrations, ETA, PDF,
                             extraction, archive import, sweeps
                             (queue: Postgres SKIP LOCKED first;
                              dedicated broker only when measured)
```

Design choices, and why:

- **Stateless API replicas** behind a load balancer. Already true for HTTP;
  the work is removing the exceptions in item 8.
- **PgBouncer** between replicas and Postgres (item 3), with direct
  connections reserved for advisory locks and `LISTEN`.
- **Redis** for the four shared-state needs (rate limits, caches, tickets,
  pub/sub) — one system, each use independently removable. Not a system of
  record for anything.
- **Read replicas** for dashboards, monitoring aggregates, and search — reads
  that tolerate seconds of lag. Inbox and document detail stay on the primary
  (read-your-writes after an approval is a correctness expectation, not a
  nicety), unless session-level lag checks are added.
- **Object storage** for attachments/archives with signed URLs, so file
  bytes stop flowing through API replicas and the CDN can cache downloads.
- **A queue for background work**, starting with Postgres itself
  (`FOR UPDATE SKIP LOCKED` claim queries — the automation engine's lease
  design already fits). A broker (NATS/SQS/Kafka) is justified only when
  queue throughput or fan-out outgrows Postgres, which is far beyond the
  first million users for this workload.
- **CDN** for the web bundle and attachment downloads. API JSON is
  authenticated and per-user; it is not CDN-cacheable, and pretending
  otherwise leaks data. gzip on API responses (nginx, enabled) is the honest
  bandwidth win there; brotli can follow if bandwidth is measured to matter.

## Stages, in the order to build them

Each stage is independently shippable and gated on a load test, not on this
document's say-so.

1. **Single host, tuned** (days). Per-user rate-limit keys (done); gzip; Postgres
   tuning (`shared_buffers`, `work_mem`, autovacuum, `pg_stat_statements`);
   pool connect timeout (done); metrics + readiness probe. Comfortably serves
   a large single company — thousands of users, hundreds concurrent.
2. **Replicas on one database** (weeks). Object storage for attachments,
   secret from environment/secret manager, Redis for rate limits + ws tickets
   + dashboard cache, PgBouncer, ≥2 API replicas, worker tier split for
   automation/PDF/extraction. Serves tens of thousands concurrent.
3. **Database scale-out** (weeks–months). Read replicas with lag-aware
   routing, dashboard rollups, notification partitioning + retention,
   concurrent-index migrations, automated failover + PITR drills, cursor
   pagination for API consumers. Serves the 1M-registered /
   six-figure-concurrent target.
4. **Beyond that** (only if measured demand exists). Shard by site/tenant
   into cells, regional deployment, dedicated realtime gateway, broker-based
   queue. This is where 1M *concurrent* lives, and it should not be built on
   speculation.

## Capacity arithmetic (from the baseline, with caveats)

On this small shared box, with the API and Postgres competing for the same
cores, one process sustains ~66 list req/s and ~38 create req/s at
concurrency 50, and the mixed soak workload ran at 75 ops/s. Treat
**~50 req/s per small unit (API + its share of database)** as the measured
order of magnitude — not a promise for other hardware.

Linear extrapolation is an upper bound, never a plan: 10k req/s of peak
traffic would naively need ~200 such units, but they would all share one
Postgres primary, which saturates long before that. The stages above exist
precisely to break that sharing in the right order — cache and read
replicas take the read majority off the primary, PgBouncer stops connection
count from being the limit, and the worker tier stops background jobs from
stealing request capacity. What fraction of traffic is reads vs writes in a
real deployment decides how far that gets; measure it before sizing
anything.


The database, not the API tier, is the shared bottleneck in every stage until
read replicas land: adding API replicas past the point where Postgres CPU
saturates buys latency, not throughput. Any capacity number quoted without
the database host's size next to it is meaningless.

## Load-test roadmap

The current harness is a regression gate, not a capacity proof. Before
claiming any stage above:

- **Real HTTP load** (k6 or equivalent) against the compose stack and then
  the replica topology: TLS, nginx limits, and JSON on the wire included.
- **Staged concurrency** to saturation (find the knee, don't just pass a
  budget): 10 → 50 → 200 → 1000 concurrent mixed readers/writers, with
  per-endpoint p95/p99 and error rates, plus Postgres CPU/IO and pool wait
  time recorded alongside.
- **Soak** at the target stage's expected peak for ≥1 hour (the existing
  15-minute soak is the template), watching memory, pool, and replication lag.
- **Spike tests**: morning sign-in rush (argon2 + login limits), month-end
  submission burst (numbering counter), automation backlog after downtime,
  websocket reconnect storm.
- **Data scale**: seed 10× the current harness (2M documents, notification
  history in the tens of millions) before trusting list/dashboard numbers.
- Keep the SLO gate (`docs/LOAD_SLO.md`) as the per-change regression check;
  tighten its budgets from recorded baselines as stages land.
