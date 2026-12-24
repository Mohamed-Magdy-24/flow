# Database discipline (reel-15 audit)

Audit of the 15 database basics against Flow, with the gaps fixed in
migration 102. Counts measured on the shipped migrations: 92 tables,
149 indexes, 215 foreign keys, 65 unique constraints, ~586 NOT NULL
columns, `created_at` on 83 tables.

| # | Basic | State |
|---|-------|-------|
| 1 | Row Level Security | **Phase 1 landed (102):** RLS enabled on every table, deny-by-default for every role except the runtime role. Per-user row policies are phase 2 (below) — do not claim row isolation yet. |
| 2 | Least-privilege roles, no admin key in the app | **Fixed (102):** API connects as `flow_app` (DML only, NOSUPERUSER, NOBYPASSRLS). Owner credentials go only to migrate/backup. No service/admin key exists in web or mobile bundles. |
| 3 | Backups | `ops/backup.sh`: checksummed bundle (dump + attachments + secret key + env snapshot), 30-day retention, encrypt off-host. |
| 4 | Restore tested | `ops/restore-drill.sh <bundle>`: restores into a scratch DB, verifies counts, drops it. Run monthly. |
| 5 | Indexes | 149 shipped; add with the query that needs them, `EXPLAIN` first. |
| 6 | Timestamps | `created_at`/`updated_at` where rows mutate; append-only tables carry `created_at` only, on purpose. |
| 7 | Soft deletes | Only where recovery/audit needs it (`deleted_at`); papers use lifecycle status + append-only audit instead of a blanket soft-delete that leaks into every query. |
| 8 | Required fields | NOT NULL at the schema, validated again at the API edge. |
| 9 | Unique constraints | Emails, codes, idempotency keys, one-active-signature etc. enforced in DB, not just app code. |
| 10 | Foreign keys | 215 shipped; no orphan rows by construction. |
| 11 | Dev/live separation | Separate `.env` per environment; `SEED_DEMO` refused in production; zero demo data on fresh installs. |
| 12 | Migrations | Numbered, forward-only, advisory-locked, readiness refuses traffic when behind. New table checklist: PK, FKs, NOT NULL, unique, timestamps, index for its main query, RLS policy (102 covers existing tables; default privileges cover grants, not RLS). |
| 13 | Connection pooling | Bounded pool (`DB_POOL_MAX`), connect/statement timeouts, PgBouncer-ready (`DATABASE_DIRECT_URL` for LISTEN/locks/migrations). |
| 14 | Audit log | Append-only `audit_log` (trigger forbids UPDATE/DELETE/TRUNCATE), hash-chained. |
| 15 | Seed data | Reference catalogue only in production; demo seed is dev/test-only and refused in production. |

## Roles

- `flow` — owner/migrator. Migrations, backups, restore. Never given to the API.
- `flow_app` — runtime. SELECT/INSERT/UPDATE/DELETE + sequence/function use.
  Cannot DROP, ALTER, create roles, or bypass RLS.

Fresh install: set `FLOW_APP_PASSWORD` in `.env`; the db init script creates
the role and migration 102 applies grants + RLS.
Existing install: after pulling, set `FLOW_APP_PASSWORD` in `.env`, run
`docker compose up -d db migrate`, then `ops/db-roles.sh` once (existing
volumes never re-run init scripts), then `docker compose up -d`.

## Phase 2: per-user RLS policies

Replace the permissive `flow_app_all` policy with policies keyed on a
transaction-local `app.user_id`: auth middleware sets it from the verified
session inside `withTransaction`, background jobs use a dedicated
`flow_worker` role with its own narrow policies, and login/registration
(which run before a user exists) move to a `flow_auth` role limited to the
auth tables. Until that lands, authorization remains enforced in the
service layer (capability + site-scope checks on every route) and RLS is
the deny-by-default second wall for other roles — not yet a per-row wall.
