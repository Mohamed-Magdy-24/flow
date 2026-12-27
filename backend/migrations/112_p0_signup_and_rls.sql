-- P0 hardening: vacant top roles are not self-claimable, and the tables added
-- after the RLS foundation (102) get the same row-security treatment.
--
-- 1) Migration 091 seeded cfo/gm with admin_grant_only = true AND
--    signup_offered = true, and registration only gated on signup_offered, so
--    an unauthenticated caller could self-register as a vacant CFO/GM. The
--    catalogue no longer offers any admin-grant-only role at sign-up, and
--    registration refuses admin-grant-only roles outright whatever this flag
--    says. The Administrator is the one exception on both sides: it is gated
--    by the one-time setup code, and no administrator exists yet to grant it.
UPDATE roles
   SET signup_offered = false, updated_at = now()
 WHERE admin_grant_only AND code <> 'administrator';

-- 2) vacant_role_escalations (106), outbound_destinations (107), sod_rules
--    (108) and cycle_versions (111) were created after migration 102 enabled
--    RLS on every then-existing table, so they had no RLS at all: the runtime
--    role's default-privilege grants reached every row unscoped, and an
--    owner/superuser runtime bypassed even the restrictive policy 110 had
--    created on vacant_role_escalations (a policy on a table without RLS
--    enabled is inert). Enable and FORCE row security on all four, with the
--    same policy shapes as the rest of the schema:
--      - permissive flow_app_all for the runtime role (migration 102 shape);
--      - restrictive flow_site_scope_restrictive on the site-scoped table
--        (migration 110 shape, recreated so it is guaranteed present);
--      - restrictive flow_context_required on the tables without site_id:
--        a row is reachable only inside a transaction that pinned a tenant
--        or system context (app.user_id / app.roles GUCs). No context is
--        fail-closed, matching withTransaction.
--    FORCE means a non-superuser table owner is subject to these policies
--    too, and the owner has no permissive policy here, so such an owner
--    cannot read/write these four tables' rows (migrations and pg_dump as a
--    non-superuser owner would need a BYPASSRLS role). The bundled compose
--    owner is the bootstrap superuser, which bypasses RLS regardless; the
--    startup runtime-role check is what keeps it out of the API.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['vacant_role_escalations', 'outbound_destinations', 'sod_rules', 'cycle_versions']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO flow_app', t);
    EXECUTE format('DROP POLICY IF EXISTS flow_app_all ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY flow_app_all ON public.%I FOR ALL TO flow_app USING (true) WITH CHECK (true)', t);
  END LOOP;
END
$$;

DROP POLICY IF EXISTS flow_site_scope_restrictive ON vacant_role_escalations;
CREATE POLICY flow_site_scope_restrictive ON vacant_role_escalations AS RESTRICTIVE
  USING (site_id IS NULL
         OR coalesce(current_setting('app.site_ids', true), '') = '*'
         OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ','))
         OR site_id::text = ANY (string_to_array(current_setting('app.site_ids', true), ',')))
  WITH CHECK (site_id IS NULL
         OR coalesce(current_setting('app.site_ids', true), '') = '*'
         OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ','))
         OR site_id::text = ANY (string_to_array(current_setting('app.site_ids', true), ',')));

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['outbound_destinations', 'sod_rules', 'cycle_versions']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS flow_context_required ON public.%I', t);
    EXECUTE format($f$
      CREATE POLICY flow_context_required ON public.%I AS RESTRICTIVE
        USING (coalesce(current_setting('app.user_id', true), '') <> ''
               OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))
        WITH CHECK (coalesce(current_setting('app.user_id', true), '') <> ''
               OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))
      $f$, t);
  END LOOP;
END
$$;
