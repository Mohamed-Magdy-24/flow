# System-design concepts audit (2026-12-17)

Fifteen concepts, audited against the code as it stands (single-host compose
deployment, one Postgres primary, measured ~50 req/s per small unit — see
`SCALING.md`). Verdicts: **implemented**, **designed-for** (the plan and the
seams exist; the topology does not yet), **N/A** (the concept does not apply
to this product at any honest scale, with the reason). Nothing here claims
1M req/s; `SCALING.md` already rejects that target for a human approval
workflow.

| # | Concept | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | CAP theorem | Implemented as a deliberate CP choice | One Postgres primary; every use case is one transaction (`infrastructure/db/pool.ts` `withTransaction`); transitions lock the paper row (`repositories/document-repository.ts` `lock()` … `FOR UPDATE`). During a partition the system refuses rather than approving a paper twice — correct for accounting approvals, where a duplicated approval is worse than downtime. The only eventual consistency is realtime notification fan-out (`pg_notify` + refetch-on-reconnect, `interfaces/http/app.ts`), where a missed ping self-heals on the next read. |
| 2 | Rate limiting | Implemented, Redis-ready | `@fastify/rate-limit` global + stricter sign-in limit (`interfaces/http/app.ts`, `routes/auth-routes.ts`), nginx `limit_req` 50 r/s per address (`web/nginx.conf`), login lockout counters in Postgres. Counters are memory by default and shared Redis when `REDIS_URL` is set, with memory fallback if Redis dies (`infrastructure/rate-limit/rate-limit-store.ts`). Known weakness, already in `SCALING.md` §1: limits key on client address, so a factory behind one NAT shares one budget; per-user keys are stage 1. |
| 3 | Idempotency | Implemented where retries exist; gap on the public API | Inbound integrations dedupe on a configured field / `x-idempotency-key` with a unique index (`migrations/060_integrations.sql`, `application/integration-service.ts`); automation webhooks dedupe on `idempotency-key` (`application/automation-service.ts`); outbound automation calls send an `idempotency-key` per step (`application/automation-engine.ts`); OData pulls dedupe on the record key (`application/odata-source-service.ts`); automation events dedupe on `dedupe_key` unique + `ON CONFLICT DO NOTHING`. Gap: a retried `POST` from web/mobile (create paper, transition) has no `Idempotency-Key` support — a lost response can create a duplicate draft. Transitions are partly protected by the row lock + `version` check (`application/document-core.ts`). See "Not staged" below. |
| 4 | Circuit breaker | Was missing; staged in this branch | Outbound calls had timeouts and retry backoff (`domain/integration-retry.ts`, 5 attempts) but nothing stopped every new call paying the full 20–30 s timeout against a dead ETA/NAV. `shared/circuit-breaker.ts` adds closed → open after 5 consecutive failures (transport error or HTTP 5xx/429; a 4xx refusal proves the dependency answered and resets the count), 30 s fail-fast cooldown, single half-open probe. Wired per-origin into the ETA client (`infrastructure/eta/eta-api-client.ts`) and per-source-origin into OData/NAV calls (`application/odata-source-service.ts`), wrapping only the network hop so SSRF-policy refusals never count. Per-process state is deliberate: each replica stops hammering independently, no shared store needed. Generic integration dispatch deliberately not wired: an open breaker there would consume the dispatcher's recorded retry attempts and dead-letter calls that were never sent. |
| 5 | SQL vs NoSQL | Implemented: SQL, with JSONB where the shape is genuinely open | Postgres 16 is the system of record; relational tables carry papers, steps, roles, audit (append-only, hash-chained). `jsonb` is used only for open-shaped data: paper `payload`, form schemas, canvas node config, audit before/after (`migrations/001_init.sql`, `055_node_model.sql`). No separate NoSQL store: the workload is joins, transactions and exact authorization predicates, and a second store would add a consistency problem to solve a scaling problem Flow does not have. Redis, when configured, is counters only — never a system of record. |
| 6 | CDN | Designed-for; assets already CDN-ready | No CDN in the single-host deployment, and API JSON is authenticated per-user data that must never be CDN-cached (`SCALING.md` target architecture). What a CDN would serve is ready: nginx serves `/assets/` as `public, immutable` for one year (`web/nginx.conf`), gzip on. Attachment downloads via CDN wait on object storage + signed URLs (stage 2). |
| 7 | Caching | Implemented, with a known blunt invalidation | Dashboard summaries: bounded LRU (200 scopes), 5-minute TTL, single-flight so concurrent requests share one computation (`application/dashboard-service.ts`, `shared/lru-cache.ts`). ETA OAuth token cached until shortly before expiry (`infrastructure/eta/eta-api-client.ts`). HTTP: immutable static assets, `private` cache headers on avatar/signature images, `no-store` on auth/configuration. Weaknesses already recorded in `SCALING.md` §4–5: any write clears the whole dashboard cache, the cache is per-process, and principal/access-rules are re-read from Postgres on every request. Principal caching was **not** staged: it trades revocation/role-change immediacy for speed and needs explicit invalidation on role/rule change — a security decision, not a small patch. |
| 8 | DB sharding | Designed-for, correctly not built | One primary today. `SCALING.md` stage 4 shards by site/tenant into cells only if measured demand reaches ~1M concurrent actives; the two-factory separation and site scoping in every query are the seam that makes that possible later. Sharding now would break cross-factory roles, global audit and gapless numbering for zero present benefit. (Numbering counters per type/site/year serialize submits of one type — noted in `SCALING.md` §9 as an audit-correct trade-off.) |
| 9 | DB replication | Designed-for | No replica in compose; backups/PITR/failover are single-host concerns today. `SCALING.md` stage 3: read replicas for dashboards/search/lag-tolerant lists, inbox and paper detail stay on the primary for read-your-writes after an approval. PgBouncer (transaction mode) comes first, with direct connections reserved for advisory locks and `LISTEN`/`NOTIFY`, which do not survive transaction pooling. |
| 10 | API gateway | Implemented in-process; no separate gateway, deliberately | The gateway functions exist where they are cheapest: nginx terminates, rate-limits and proxies `/api/`; Fastify plugins do CORS, helmet headers, rate limiting, auth hooks and validation (`interfaces/http/app.ts`). A separate gateway product (Kong/APISIX/cloud) would add a hop and an operations surface to serve one API on one host. It becomes a real question only with multiple services or third-party API consumers; the versioned `/api/v1` prefix is the seam. |
| 11 | Load balancer | Designed-for; API already stateless | One `api` container, nginx proxies to it directly (no upstream pool). HTTP replicas need no sticky sessions (JWT auth, state in Postgres), and scheduled jobs already run under a Postgres advisory lock so replicas do not double-run (`infrastructure/db/job-lock.ts`). Blockers to actually adding replicas are named in `SCALING.md` §2/§8: local attachment disk + integration-secret key file, per-process websocket tickets (`infrastructure/realtime/tickets.ts`), dashboard cache. Rate limits are no longer a blocker (Redis store). |
| 12 | Reverse proxy | Implemented | nginx (`web/nginx.conf`): serves the web bundle, proxies `/api/` with forwarded headers and websocket upgrade, per-address `limit_req`, gzip, security headers, `server_tokens off`. The API trusts `X-Forwarded-For` only for the configured proxy hops (`TRUST_PROXY_HOPS`, `trustProxyOption` in `interfaces/http/app.ts`). TLS termination is left to whatever fronts the host in production — worth stating in the deployment runbook for the actual host. |
| 13 | Consistent hashing | N/A | Nothing is partitioned across a changing set of nodes: no sharded data, no cache cluster, single Redis for counters (key placement is Redis's problem only in cluster mode, which is not used). The one place hashing-by-key appears is exact dedupe keys in Postgres unique indexes, where correctness needs exactness, not ring placement. Revisit only if stage-4 cells or a Redis cluster ever land. |
| 14 | Bloom filters | N/A | Every membership question Flow asks — has this integration event arrived, has this automation event fired, is this token revoked — must be exact: a false positive would silently drop a paper or an approval. All are answered by indexed Postgres lookups at human-workflow volume. A bloom filter buys memory at scales (billions of keys, cache-penetration defense) this product does not operate at. |
| 15 | Distributed locking | Implemented, via Postgres | Three granularities, all in the database every replica already shares: row locks on the paper for cycle transitions (`document-repository.ts` `lock()`, used by lifecycle/actions services inside the transaction), session advisory locks so each scheduled job runs on one replica (`infrastructure/db/job-lock.ts`, fixed key per job), and a transaction advisory lock serializing the audit hash chain (`repositories/audit-repository.ts`). No Redis/ZooKeeper lock service: Postgres is already the coordination point, and lock lifetime tied to the transaction/connection cannot leak the way a TTL lock can. Caveat recorded in `SCALING.md` §3: session advisory locks must bypass PgBouncer transaction pooling when that lands. |

## Landed with this change

- `backend/src/shared/circuit-breaker.ts` — breaker + bounded per-key
  registry + `CircuitOpenError` ("…is not answering, so this call was not
  sent; try again in Ns"), so a breaker refusal is never mistaken for a
  submission ETA/NAV received. For ETA the refusal is recorded as a failed
  attempt with that message, like a transport failure.
- Wiring in `eta-api-client.ts` (per ETA origin: identity and invoicing API
  fail independently) and `odata-source-service.ts` (per source origin, wrapping both the fetch and the NTLM raw-http transports; only the final NTLM answer counts, never the 401 challenge).
  Defaults: 5 consecutive failures, 30 s cooldown; tunable via constructor
  options, following the existing `timeoutMs` pattern. No behaviour change
  while the dependency answers, including 4xx refusals.
- `backend/test/unit/circuit-breaker.test.ts` — 9 tests: open/fail-fast,
  success resets, returned-5xx counting with 4xx reset, half-open probe
  success/failure, single-probe concurrency, registry bound, and the ETA +
  ETA + OData wiring through their existing test seams, plus the OData NTLM raw-http transport against a local server.

## Not staged, and why

- **General HTTP `Idempotency-Key` for web/mobile writes** (the one real
  gap): done properly it needs a migration (numbering must be taken against
  current main, not this base), per-user key scoping, request-body hashing,
  stored-response replay (which stores paper data a second time), an expiry
  purge, and client changes to send keys. Half of that is worse than none.
  Recommended shape when scheduled: `idempotency_keys(user_id, key,
  method, path, body_hash, status, response, created_at)` with a unique
  index on `(user_id, key)`, 24 h retention swept by the existing retention
  job, applied first to paper creation only.
- **Principal/access-rules caching**: security-sensitive invalidation;
  see concept 7.
- **Per-user rate-limit keys** (NAT problem): small, but it changes limits
  every factory feels and belongs with the stage-1 tuning + load test in
  `SCALING.md`, not bundled into this branch.
