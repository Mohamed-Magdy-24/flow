-- Database least-privilege foundation (reel-15 audit).
--
-- Before this migration the API connected as `flow`, the database owner and
-- bootstrap superuser: any SQL injection or compromised API process could
-- DROP tables, read every row and bypass row security entirely. The runtime
-- now connects as `flow_app`: LOGIN, NOSUPERUSER, NOBYPASSRLS, DML only
-- (SELECT/INSERT/UPDATE/DELETE), no DDL. Migrations and backups keep using
-- the owner role, which the API container no longer receives.
--
-- The role is created without a password on purpose: passwords never live in
-- migrations. Fresh installs set it from FLOW_APP_PASSWORD via the db init
-- script (ops/db-init/01-roles.sh); existing installs run ops/db-roles.sh
-- once. Until a password is set the role cannot log in at all.
--
-- Row Level Security is enabled on every table with a single permissive
-- policy for flow_app. That is deliberately phase 1: it makes RLS
-- deny-by-default for every other present/future role and proves the runtime
-- works under RLS, but it does not yet scope rows per user. Phase 2 replaces
-- the permissive policy with per-user policies driven by a transaction-local
-- app.user_id set from the authenticated request (see docs/DATABASE.md).
-- FORCE is intentionally not set: the owner must keep bypassing RLS so
-- migrations, seed-reference and pg_dump keep working.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'flow_app') THEN
    CREATE ROLE flow_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO flow_app;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO flow_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO flow_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO flow_app;
-- Tables/sequences/functions created by future migrations (run as owner)
-- inherit the same runtime grants automatically.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO flow_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO flow_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO flow_app;

DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    EXECUTE format('DROP POLICY IF EXISTS flow_app_all ON public.%I', t.tablename);
    EXECUTE format(
      'CREATE POLICY flow_app_all ON public.%I FOR ALL TO flow_app USING (true) WITH CHECK (true)',
      t.tablename
    );
  END LOOP;
END
$$;
