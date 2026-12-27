# Multi-tenancy in Flow

Tenant = a **site** (UI: Location). Model: **hybrid shared-schema** —
one database, `site_id` on tenant rows, application authorization first,
Postgres RLS as the second wall. No schema/database per tenant:
migrations, backups, cross-site roles and reporting stay single-path,
and a new location is a row, not a deployment.

## Resolver

The tenant is resolved from the **authenticated principal** (session →
`user_sites` + role reach, the typed `siteScope` in
`backend/src/domain/site-scope.ts`), never from a subdomain, header or
body field a client can forge. The scope is `all`, `sites` (exactly
these), or `allExcept` (a global allow with a factory-scoped deny — deny
wins, in the rules evaluator's documented order). `runWithTenant`
(`backend/src/infrastructure/db/tenant-context.ts`) carries it through
the request; `withTransaction` pins it as transaction-local GUCs
`app.user_id` / `app.site_ids`, where `allExcept` is written `!id,id`
and migration 113 teaches the restrictive RLS policies to read it.

## Isolation layers

- **Rows**: every site-scoped table has `site_id`; services filter by
  visible sites; RLS phase 1 (migration 102) made the runtime role
  least-privilege (`flow_app`, NOBYPASSRLS) with deny-by-default for
  non-runtime roles. Phase 2 (migration 104) adds `tenant_isolation`
  policies on every `site_id` table keyed on `app.site_ids`.
  Honest limit: while some paths still run without a tenant context
  (jobs/bootstrap), the empty-context arm is permissive; flipping it
  to deny is the follow-up once all request paths are wrapped.
- **Cache**: dashboard cache keys include the typed site scope and
  department scope; writes bump a generation that invalidates entries.
  No cache key is tenant-blind.
- **Files**: attachment keys are `<documentId>/<uuid>-<name>`; access
  goes through the authorized document/archive row, never a guessable
  path. Keys carry no tenant data; a site prefix is cosmetic only.
- **Logs**: request log lines carry the tenant site list (`sites`)
  alongside method/path/id; query strings are dropped. Audit log rows
  are hash-chained and site-scoped through their document/user.
- **Realtime/notifications**: scoped by recipient user, whose site
  reach is checked at send and read time.

## Quotas

`site_quotas` (migration 104): optional per-site caps on users,
documents per month and storage bytes; `site_usage` view reports
current users and documents this month. NULL = unlimited (default, so
existing locations are unaffected). Enforcement points: user
assignment, document creation, attachment commit — check quota inside
the same transaction as the write. Rate limits remain per user/IP on
top of quotas.

## Noisy neighbour

Per-user rate limits, bounded pool with statement/connect timeouts,
pagination caps and upload size caps already bound one tenant's blast
radius on the shared host. True resource isolation (separate pools /
hosts per large tenant) is a deployment decision, not a code change,
and is not claimed here.
