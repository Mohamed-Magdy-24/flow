# Flow security & scale audit — attack thinking, honest numbers

Base: `main` `3dad086` (verified via GitHub reads of `docker-compose.yml`,
`backend/src/config/env.ts`; combined staged tree for `app.ts`/`auth-hooks.ts`).
Date: 2026-12-23. No push. This extends `docs/SCALING.md`; it does not replace it.

## Honest numbers first (the claims, audited)

Measured unit (docs/SCALING.md, 2026-12-15, 20k users / 200k documents, shared
~1.5-CPU box, in-process harness, no wire/TLS): create 38 req/s, list 66 req/s
at concurrency 50. **Planning unit ≈ 50 req/s per small unit.** Real HTTP will
be worse; a bigger host raises the unit, not the orders of magnitude.

| Claim | What it demands | Verdict |
| --- | --- | --- |
| 1M registered users | Storage/indexes; traffic = whatever actives generate | ✅ Achievable, staged path below |
| 1M daily active | ~100–200k concurrent, ~10–40k req/s peak (1 req / 5–10 s per active person) | ⚠️ Hard but conventional: replicas + PgBouncer + Valkey + object storage + read replicas |
| 1M concurrent active | ~100–200k req/s + 1M websockets | ❌ Different system: factory cells/shards, dedicated realtime tier |
| 1M req/s | 20,000 naive units @50 req/s, all sharing one Postgres primary that saturates first | ❌ Not a human approval-workflow target; only CDN static assets should see it |
| 1M papers/sec (DB writes) | 86.4 billion papers/day; ~173 GB–864 GB/day at 2–10 KB/paper all-in before WAL/replicas/backups; 2 GB/s = 16 Gbit/s ingress for bodies alone; ~3M auth queries/s before any paper exists | ❌ Physically/sanely impossible on single host, and past any approval architecture: it serializes on the global audit hash-chain lock (`pg_advisory_xact_lock`, held to commit — 5 ms hold ⇒ ~200 audited writes/s ceiling, replicas irrelevant) and gapless per-(type,site,year) numbering counter. Both are correctness features; removing them is a product decision (per-site chains, gapped sequences), not an optimization |
| 10M papers/sec | 10× all of the above (~1.73 PB/day at 2 KB/paper) | ❌ Fantasy figure; never quote it |

What each component buys / does not buy: **LB + API replicas** — linear HTTP
until Postgres CPU or the audit lock saturates. **PgBouncer (transaction)** —
removes connection count as the limit (pool 20/replica vs stock 100
connections ≈ 4 replicas today); adds no DB CPU; session state (LISTEN,
session advisory locks, plain SET, temp tables) must use the direct address —
already split via `DATABASE_DIRECT_URL`. **Valkey/Redis** — shared rate-limit
counters, principal/dashboard cache, ws tickets; never a system of record;
outage must degrade to per-process counting (it does). **Read replicas** —
offload lag-tolerant reads (dashboard/search/lists); inbox/detail stay on
primary for read-your-writes. **Partitioning** — notifications/audit by month
past ~10M rows; does not raise single-primary write throughput. **Object
storage + CDN** — attachment bytes and static assets stop flowing through API
replicas; prerequisite for replicating at all (attachments + integration-secret
key are local volumes today). **Worker tier** (Postgres `SKIP LOCKED` queue
first, broker only when measured) — automation (~2 steps/s default, sequential,
one 10 s HTTP step stalls the tick), PDF/Chromium, extraction, ETA, paper-push
stop stealing request capacity. **Factory cells** — the only way past one
primary's write ceiling; factory binding is already the shard key.

Bottlenecks in bite order: (1) nginx 50 req/s **per address** — one factory
NAT egress = 50 req/s for the whole site, bites before CPU/DB; per-account API
limiting already landed, nginx zone still needs a NAT-aware ceiling or
authenticated-aware limiting at the LB. (2) Single host: 1 api + 1 db, local
attachment/key volumes. (3) Connection math (above). (4) Global write
serialization (above). (5) Per-request auth DB reads (now folded to one
principal+revocation query; rules read remains). (6) Dashboard aggregates
(5-min cache, generation-checked invalidation landed; rollups at scale).
(7) Automation/integration throughput; NAV OData per-person links cannot be
cached/pooled across users, so NAV — an ERP — caps integration throughput far
below Flow's own. (8) In-process state: ws tickets/hub, dashboard cache,
extraction slots; every `pg_notify` fans out to every replica. (9) Hot reads:
inbox visibility, trigram search, OFFSET deep pages. (10) Ops: plain
`CREATE INDEX` migrations block writes at size (concurrent builds), no
PITR/failover drill on single host.

## How Flow could be hacked / leak / be brought down

Already strong (verified in code/tests): argon2id at OWASP minimum with
production floor enforced; JWT alg/iss/aud/expiry + revocation + refresh
rotation with reuse detection and absolute TTL; login lockout per
(email,address) + account backstop + per-address, enumeration-safe answers;
capability checks before body parsing, service re-enforces; `X-Active-Site`
validated against membership; helmet + CSP + `private, no-store` on API;
1 MB body limit, multipart bounds, upload extension/MIME blocklist; SSRF
guards on OData/integration egress (per-hop, per-resolved-address, credential
headers dropped cross-origin); nginx overwrites `X-Forwarded-For` (not append)
and API port is not published, so `TRUST_PROXY_HOPS=1` is sound **only while
that topology holds**; audit hash chain; integration secrets sealed, key file
separate; attack-surface integration tests (forged tokens, CSRF header,
mass assignment, injection-shaped input, CORS near-miss).

Residual risks, ranked:

1. **Compromised admin / insider (threat model Magdy named).** One admin
   session can reassign factories/roles, share integrations, export archive.
   Mitigations present: TOTP available, audit chain. Residual: TOTP not
   forced for privileged roles; no step-up re-auth for role/factory/secret
   changes; no dual-control. Fix: require TOTP enrollment for
   admin/CFO-equivalent capabilities, step-up (password+TOTP) on
   capability-granting and secret-revealing actions, alert on privilege
   changes. Product decision, not a small patch.
2. **No DB row-level security.** Factory isolation is application-enforced;
   one missing `WHERE site_id` in a new query leaks cross-factory (OWASP
   API1 BOLA — top API risk). RLS with `FORCE`, non-BYPASSRLS app role,
   `SET LOCAL app.site_ids` per transaction (pooler-safe) is defense in
   depth. Large, careful migration — staged as design, not code, here.
   Interim: BOLA test matrix (two factories × every object route, swap ids,
   expect 404) in CI.
3. **CORS misconfiguration (fixed in this slice).** `CORS_ORIGINS=*` with
   credentialed CORS was accepted at boot. Now exact http(s) origins only,
   wildcard/`null`/credentials/path rejected; page-size and access-TTL
   bounds added. See `backend/src/config/env.ts` + tests.
4. **Credential stuffing / password spraying at scale.** Per-address limits
   fail behind NAT and against distributed IPs; account backstop (100)
   can be used to lock a victim out (availability tradeoff, deliberate).
   Fix path: breached-password check at set/change, TOTP for privileged
   roles (above), alerting on lockout spikes. Argon2 itself is a DoS
   surface: ~19 MiB × concurrency per login attempt — login route needs
   its own concurrency cap separate from general rate limit, or a login
   flood starves the API process (memory/CPU) before limits trip.
5. **Resource exhaustion (OWASP API4).** Zip/archive import, bulk-zip,
   PDF render (Chromium), extraction, dashboard aggregates, trigram
   search, deep OFFSET — all bounded individually, but they share the API
   process/pool (20 connections, 30 s statement timeout). A few expensive
   authenticated requests can saturate the pool and 503 everyone
   (connect timeout fails fast — good — but availability still lost).
   Fix: worker tier + separate pool/bulkhead for heavy routes, per-user
   concurrency caps on export/print/search.
6. **SSRF via integrations/ETA overrides.** Guards exist; residual is
   DNS-rebinding TOCTOU if resolution is checked then re-resolved at
   connect, and operator-set `ETA_*_BASE_URL`/bridge URL pointing inward.
   Fix: pin resolved IP at connect (or egress allowlist at network layer),
   document bridge token as a high-value secret, loopback-only bridge.
7. **File-upload → stored XSS / parser exploits.** Blocklist (not
   allowlist) for extensions/MIME; PDFs/images parsed by Chromium/OCR.
   Residual: polyglot/SVG/HTML served inline. Fix: serve attachments
   `Content-Disposition: attachment` + `nosniff` + sandboxed origin for
   previews, allowlist types per paper type, AV/scan hook at scale.
8. **Secrets at rest on one host.** Integration-secret key file + DB volume
   + attachments on the same host: host compromise = everything; backup
   without key = secrets unrecoverable, backup with key = full leak.
   Fix: secret manager/KMS envelope encryption, encrypted PITR backups
   off-host, restore drills. Setup code file mode 0600 — keep it that way.
9. **Realtime/websocket abuse.** Per-user socket/ticket caps exist;
   `REALTIME_REQUIRE_ORIGIN` defaults off (mobile needs it off) — ticket
   theft = live invalidation stream (low data, but presence/activity
   leak). 1M sockets is a separate tier, not this hub.
10. **Supply chain / deployment.** Single-host compose, images by tag
    (pin digests), no SBOM/signing noted; GitHub account is the release
    root of trust (2FA deadline known to owner). Fix: digest pins,
    dependency audit + gitleaks in CI (present), branch protection.
11. **Homograph/unicode identity confusion** beyond NFC (known residual):
    lookalike names/emails for social engineering inside the factory.
    Fix: confusable-skeleton check on email/name at creation.
12. **Availability single points:** one Postgres, one host, one nginx;
    disk fill via attachments/audit/notifications (retention exists for
    tokens/login attempts; attachment quota per factory does not).
    Fix: disk alerts, per-site storage quota, WAL/backup monitoring.

## Staged in this slice (safe, small, no loading-file overlap)

- `backend/src/config/env.ts` — CORS origin validation + page-size/TTL bounds.
- `backend/test/unit/config-cors-bounds.test.ts` — 4 tests, verified green
  in an isolated overlay (vitest 4/4). Full CI still required before merge.
- This document.

Not staged as code (needs product/CI decisions): RLS, forced TOTP/step-up,
worker tier, object storage, nginx NAT-aware limiting, login concurrency cap.
Each is listed above with the exact shape of the fix.

## Load-test gates before claiming any stage

Real-HTTP k6 through nginx/TLS (not in-process), staged concurrency to
saturation with p95/p99 + Postgres CPU/pool-wait, ≥1 h soak, spike tests
(sign-in rush/argon2, month-end numbering burst, automation backlog drain,
websocket reconnect storm), 10× data seed (2M documents) before trusting
list/dashboard numbers. Quote only measured figures.
