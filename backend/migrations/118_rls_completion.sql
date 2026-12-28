-- RLS completion: every public table classified, forced, fail-closed.
--
-- Audit state before this migration (104 public tables after 117):
--   * RLS enabled everywhere, but FORCE on only 8 tables. A runtime
--     connected as the (non-superuser) table owner bypassed RLS on the
--     other 96; only the startup role check stood in the way.
--   * The 21 site-scoped tables carried the restrictive site-scope policy
--     (113), but a row with site_id NULL passed with no context at all,
--     and the permissive tenant_isolation policy (104) still treated an
--     empty app.site_ids as "see everything".
--   * 76 of the 83 tables without site_id (users, refresh_tokens,
--     setup_code, push_subscriptions, ...) had only the permissive
--     flow_app_all policy: the runtime role could read and write every
--     row with no tenant context pinned. Only 7 had flow_context_required.
--   * The site_usage view ran with the view owner's rights
--     (security_invoker off), so it read past the caller's RLS scope.
--   * Tables created by future migrations inherited DML grants for
--     flow_app (102 default privileges) but no RLS at all -- the exact
--     hole 112 had to patch after the fact.
--
-- Classification, applied to every public base/partitioned table by
-- flow_rls_apply() and to future tables by an event trigger:
--   * site-scoped (has site_id): restrictive policy requiring a pinned
--     context AND the row's site in scope (113 '!' form kept; a NULL
--     site_id is a global row, visible to any pinned context, never to
--     an empty one).
--   * context-required (no site_id): restrictive policy requiring a
--     pinned context (app.user_id set, or the system role).
-- Both also get ENABLE + FORCE ROW LEVEL SECURITY, the permissive
-- flow_app_all policy for the runtime role, and no PUBLIC access.
-- FORCE has no owner policy on purpose: migrations/backups run as the
-- bootstrap superuser (which bypasses RLS) or a BYPASSRLS role, and the
-- API must never connect as the owner -- assertRuntimeDbRole refuses
-- that in production. A non-superuser owner used for migrations would
-- be subject to these policies and could not seed; that deployment
-- shape is not supported, as 112 already recorded for four tables.
--
-- Secret columns are registered with a 'secret:' column comment below.
-- They stay readable by flow_app: the application itself must compare
-- password/token hashes and unseal integration secrets, and PostgreSQL
-- requires SELECT on a column even to reference it in WHERE, so a
-- column-level REVOKE would break login, refresh, webhook and dispatch
-- lookups. Closing that fully needs SECURITY DEFINER accessors (or a
-- second role/pool for secret material) and is tracked as the one
-- partial gate; the registry comment is what a guard test checks so a
-- new secret column cannot land unclassified.

-- Drop a previously installed classify trigger first: this migration's own
-- ALTER TABLE statements must not fire it (it is recreated at the end).
DROP EVENT TRIGGER IF EXISTS flow_rls_classify;

CREATE OR REPLACE FUNCTION public.flow_rls_apply(target regclass) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  rel record;
  has_site boolean;
  ctx text := $e$(coalesce(current_setting('app.user_id', true), '') <> ''
    OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))$e$;
  site_ok text := $e$(site_id IS NULL
    OR coalesce(current_setting('app.site_ids', true), '') = '*'
    OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ','))
    OR (left(coalesce(current_setting('app.site_ids', true), ''), 1) = '!'
        AND NOT (site_id::text = ANY (string_to_array(substring(current_setting('app.site_ids', true) from 2), ','))))
    OR (left(coalesce(current_setting('app.site_ids', true), ''), 1) <> '!'
        AND site_id::text = ANY (string_to_array(coalesce(current_setting('app.site_ids', true), ''), ','))))$e$;
BEGIN
  SELECT c.relname, c.relkind, n.nspname INTO rel
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE c.oid = target;
  IF rel.nspname <> 'public' OR rel.relkind NOT IN ('r', 'p') THEN
    RETURN;
  END IF;
  SELECT EXISTS (SELECT 1 FROM pg_attribute a
                  WHERE a.attrelid = target AND a.attname = 'site_id'
                    AND a.attnum > 0 AND NOT a.attisdropped) INTO has_site;

  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', rel.relname);
  EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', rel.relname);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', rel.relname);
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'flow_app') THEN
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO flow_app', rel.relname);
    EXECUTE format('DROP POLICY IF EXISTS flow_app_all ON public.%I', rel.relname);
    EXECUTE format('CREATE POLICY flow_app_all ON public.%I FOR ALL TO flow_app USING (true) WITH CHECK (true)', rel.relname);
  END IF;
  -- The 104 permissive policy treated empty context as visible; the
  -- restrictive policies below are the only scope now.
  EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON public.%I', rel.relname);
  IF has_site THEN
    EXECUTE format('DROP POLICY IF EXISTS flow_context_required ON public.%I', rel.relname);
    EXECUTE format('DROP POLICY IF EXISTS flow_site_scope_restrictive ON public.%I', rel.relname);
    EXECUTE format('CREATE POLICY flow_site_scope_restrictive ON public.%I AS RESTRICTIVE USING (%s AND %s) WITH CHECK (%s AND %s)',
                   rel.relname, ctx, site_ok, ctx, site_ok);
  ELSE
    EXECUTE format('DROP POLICY IF EXISTS flow_site_scope_restrictive ON public.%I', rel.relname);
    EXECUTE format('DROP POLICY IF EXISTS flow_context_required ON public.%I', rel.relname);
    EXECUTE format('CREATE POLICY flow_context_required ON public.%I AS RESTRICTIVE USING %s WITH CHECK %s',
                   rel.relname, ctx, ctx);
  END IF;
  -- Classification marker, appended without clobbering an existing comment;
  -- a table that gains/loses site_id later has its marker corrected.
  DECLARE
    marker text := CASE WHEN has_site THEN 'rls:site-scoped' ELSE 'rls:context-required' END;
    existing text := coalesce(obj_description(target::oid), '');
  BEGIN
    IF existing NOT LIKE '%' || marker || '%' THEN
      existing := trim(replace(replace(existing, 'rls:site-scoped', ''), 'rls:context-required', ''));
      EXECUTE format('COMMENT ON TABLE public.%I IS %L', rel.relname,
        coalesce(nullif(existing, '') || ' ', '') || marker);
    END IF;
  END;
END
$$;
REVOKE ALL ON FUNCTION public.flow_rls_apply(regclass) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_rls_apply(regclass) FROM flow_app;

-- flow_tenant_visible (104) treated empty context as visible. No policy
-- uses it after this migration; fix the semantics anyway so nothing can
-- resurrect the fail-open arm by referencing it.
CREATE OR REPLACE FUNCTION public.flow_tenant_visible(row_site uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN coalesce(current_setting('app.user_id', true), '') = ''
         AND NOT ('system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))
      THEN false
    WHEN current_setting('app.site_ids', true) = '*' THEN true
    WHEN 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')) THEN true
    WHEN row_site IS NULL THEN true
    WHEN left(coalesce(current_setting('app.site_ids', true), ''), 1) = '!'
      THEN NOT (row_site::text = ANY (string_to_array(substring(current_setting('app.site_ids', true) from 2), ',')))
    ELSE row_site::text = ANY (string_to_array(coalesce(current_setting('app.site_ids', true), ''), ','))
  END
$$;

DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  LOOP
    PERFORM public.flow_rls_apply(t.oid::regclass);
  END LOOP;
END
$$;

-- Views read with the caller's rights and RLS scope, not the owner's.
DO $$
DECLARE v record;
BEGIN
  FOR v IN
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'v'
  LOOP
    EXECUTE format('ALTER VIEW public.%I SET (security_invoker = true)', v.relname);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', v.relname);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'flow_app') THEN
      EXECUTE format('GRANT SELECT ON public.%I TO flow_app', v.relname);
    END IF;
  END LOOP;
END
$$;

-- Sequences: runtime may use them, PUBLIC may not.
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO flow_app;

-- Secret-column registry (see header). Idempotent: only columns that
-- exist get the marker, appended to any existing comment.
DO $$
DECLARE
  pair text[];
  existing text;
BEGIN
  FOREACH pair SLICE 1 IN ARRAY ARRAY[
    ['users', 'password_hash'],
    ['refresh_tokens', 'token_hash'],
    ['setup_code', 'code_hash'],
    ['user_totp', 'secret_sealed'],
    ['user_totp', 'pending_secret_sealed'],
    ['totp_login_challenges', 'token_hash'],
    ['totp_recovery_codes', 'code_hash'],
    ['integration_tokens', 'token_hash'],
    ['integration_sources', 'secret_cipher'],
    ['integration_endpoints', 'secret_cipher'],
    ['portal_connections', 'secret_cipher'],
    ['eta_issuer_profiles', 'client_secret_sealed'],
    ['automation_webhook_tokens', 'token_hash'],
    ['push_subscriptions', 'sealed'],
    ['push_deliveries', 'lease_token'],
    ['audit_log', 'hash'],
    ['audit_log', 'prev_hash'],
    ['http_idempotency_keys', 'request_hash'],
    ['eta_documents', 'canonical_hash'],
    ['privilege_change_requests', 'base_hash'],
    ['user_signatures', 'image'],
    ['document_signatures', 'image'],
    ['users', 'avatar']
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = pair[1] AND column_name = pair[2]) THEN
      SELECT col_description((quote_ident(pair[1]))::regclass::oid,
                             (SELECT attnum FROM pg_attribute
                               WHERE attrelid = (quote_ident(pair[1]))::regclass::oid AND attname = pair[2]))
        INTO existing;
      IF coalesce(existing, '') NOT LIKE '%secret:%' THEN
        EXECUTE format('COMMENT ON COLUMN public.%I.%I IS %L', pair[1], pair[2],
          coalesce(nullif(existing, '') || ' ', '')
            || 'secret: credential material; never expose in API responses, logs or exports');
      END IF;
    END IF;
  END LOOP;
END
$$;

-- Future tables classify themselves. CREATE EVENT TRIGGER needs a
-- superuser; the bundled migrator is the bootstrap superuser. A
-- non-superuser migrator gets a loud notice instead of a failed deploy,
-- and the guard test then fails until the trigger is installed by hand.
CREATE OR REPLACE FUNCTION public.flow_rls_classify_new_table() RETURNS event_trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE cmd record;
BEGIN
  -- flow_rls_apply issues ALTER TABLE, which would re-fire this trigger;
  -- the transaction-local guard makes the nested firing a no-op.
  IF coalesce(current_setting('flow.rls_classifying', true), '') = '1' THEN
    RETURN;
  END IF;
  PERFORM set_config('flow.rls_classifying', '1', true);
  FOR cmd IN SELECT * FROM pg_event_trigger_ddl_commands() LOOP
    IF cmd.schema_name = 'public' AND cmd.object_type IN ('table', 'table column') THEN
      PERFORM public.flow_rls_apply(cmd.objid::regclass);
    END IF;
  END LOOP;
  PERFORM set_config('flow.rls_classifying', '', true);
END
$$;
REVOKE ALL ON FUNCTION public.flow_rls_classify_new_table() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_rls_classify_new_table() FROM flow_app;

DO $$
BEGIN
  IF (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) THEN
    DROP EVENT TRIGGER IF EXISTS flow_rls_classify;
    CREATE EVENT TRIGGER flow_rls_classify
      ON ddl_command_end WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'ALTER TABLE')
      EXECUTE FUNCTION public.flow_rls_classify_new_table();
  ELSE
    RAISE NOTICE 'flow_rls_classify event trigger NOT installed: migrator % is not a superuser; new public tables will not auto-classify for RLS', current_user;
  END IF;
END
$$;
