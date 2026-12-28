-- Secret columns: credential material leaves the runtime role's SELECT reach.
--
-- Migration 118 registered the secret columns but left them readable by
-- flow_app, because the application compared hashes and unsealed secrets
-- with plain SELECTs. That meant any SQL injection (or any other query
-- running as flow_app) could bulk-read every password hash, refresh-token
-- hash, TOTP secret and push credential in one statement.
--
-- This migration closes that for every credential column whose readers all
-- live in infrastructure repositories:
--   users.password_hash, refresh_tokens.token_hash, setup_code.code_hash,
--   user_totp.secret_sealed / pending_secret_sealed,
--   totp_recovery_codes.code_hash, totp_login_challenges.token_hash,
--   automation_webhook_tokens.token_hash, push_subscriptions.sealed,
--   push_deliveries.lease_token, eta_issuer_profiles.client_secret_sealed.
-- For each, flow_app loses table-level SELECT and regains SELECT only on
-- the non-secret columns (PostgreSQL cannot subtract a column from a
-- table grant), so SELECT *, a bare secret-column read, and even a WHERE
-- on the secret column are all refused for the runtime role. INSERT,
-- UPDATE and DELETE stay: the secret columns are write-only for flow_app.
--
-- The legitimate reads move behind SECURITY DEFINER accessors owned by the
-- migrator. Each accessor re-checks the pinned tenant context the RLS
-- policies read (app.user_id / app.roles / app.site_ids) and fails closed:
-- hash lookups and dispatch need the explicit system context (auth and
-- webhook routes, background jobs), per-account secrets need the system
-- context or that same account pinned, and the ETA secret needs the
-- system context or the profile's site inside the pinned site scope.
-- Knowing an id or an email is therefore not enough to pull a secret out
-- of an ordinary authenticated request for somebody else.
--
-- NOT closed here, deliberately and visibly: integration_tokens.token_hash,
-- integration_sources.secret_cipher, integration_endpoints.secret_cipher
-- and portal_connections.secret_cipher are still read by direct queries in
-- the application layer (webhook receipt, dispatch, OData source load,
-- portal actions). Revoking them before those readers move behind
-- accessors would break dispatch and sign-in to Navision/Portal, so they
-- stay registered 'secret:' (118) and readable until that slice lands;
-- flow_secret_restrict_known below is the one place to add them then.
-- Integrity hashes (audit_log.hash/prev_hash, eta canonical_hash,
-- http_idempotency_keys.request_hash, privilege base_hash) and personal
-- images (avatar, signature image) are not credential material and stay
-- readable; revealing them compromises no credential.
--
-- flow_rls_apply is restated so the event trigger cannot undo this: it
-- used to re-GRANT table SELECT on every ALTER TABLE. It now re-applies
-- the column restriction after granting, and a newly created table whose
-- columns look like credential material is restricted (and registered)
-- at creation, before any reader can depend on reading it.

DROP EVENT TRIGGER IF EXISTS flow_rls_classify;

-- Context helpers. STABLE, search_path pinned; EXECUTE is for flow_app and
-- the definer accessors only, never PUBLIC.
CREATE OR REPLACE FUNCTION public.flow_secret_system_ok() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ','))
$$;

CREATE OR REPLACE FUNCTION public.flow_secret_self_or_system(owner_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT public.flow_secret_system_ok()
      OR coalesce(current_setting('app.user_id', true), '') = owner_id::text
$$;

CREATE OR REPLACE FUNCTION public.flow_secret_site_ok(row_site uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT public.flow_secret_system_ok()
      OR coalesce(current_setting('app.site_ids', true), '') = '*'
      OR (left(coalesce(current_setting('app.site_ids', true), ''), 1) = '!'
          AND NOT (row_site::text = ANY (string_to_array(substring(current_setting('app.site_ids', true) from 2), ','))))
      OR (left(coalesce(current_setting('app.site_ids', true), ''), 1) <> '!'
          AND row_site::text = ANY (string_to_array(coalesce(current_setting('app.site_ids', true), ''), ',')))
$$;

-- Restrict one table: flow_app keeps SELECT on every column except the
-- named secret ones. No-op when flow_app does not exist yet (102 creates
-- it before any later migration in a real install) or the table is gone.
CREATE OR REPLACE FUNCTION public.flow_secret_restrict(target regclass, secret_cols text[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  relname text;
  cols text;
BEGIN
  SELECT c.relname INTO relname FROM pg_class c WHERE c.oid = target;
  IF relname IS NULL OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'flow_app') THEN
    RETURN;
  END IF;
  SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum) INTO cols
    FROM pg_attribute a
   WHERE a.attrelid = target AND a.attnum > 0 AND NOT a.attisdropped
     AND NOT (a.attname = ANY (secret_cols));
  EXECUTE format('REVOKE SELECT ON public.%I FROM flow_app', relname);
  IF cols IS NOT NULL THEN
    EXECUTE format('GRANT SELECT (%s) ON public.%I TO flow_app', cols, relname);
  END IF;
  EXECUTE format('REVOKE SELECT ON public.%I FROM PUBLIC', relname);
END
$$;

-- The known restricted set, plus credential-shaped columns of a table
-- that has never been classified (fresh CREATE TABLE): those are
-- restricted and registered immediately. Existing unconverted tables
-- (the integration/portal secrets named in the header) are not pattern-
-- restricted on ALTER, so a deploy cannot break their live readers.
CREATE OR REPLACE FUNCTION public.flow_secret_restrict_known(target regclass, fresh boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  relname text;
  known text[];
  patterned text[];
  col record;
BEGIN
  SELECT c.relname INTO relname FROM pg_class c WHERE c.oid = target;
  IF relname IS NULL THEN
    RETURN;
  END IF;
  known := CASE relname
    WHEN 'users' THEN ARRAY['password_hash']
    WHEN 'refresh_tokens' THEN ARRAY['token_hash']
    WHEN 'setup_code' THEN ARRAY['code_hash']
    WHEN 'user_totp' THEN ARRAY['secret_sealed', 'pending_secret_sealed']
    WHEN 'totp_recovery_codes' THEN ARRAY['code_hash']
    WHEN 'totp_login_challenges' THEN ARRAY['token_hash']
    WHEN 'automation_webhook_tokens' THEN ARRAY['token_hash']
    WHEN 'push_subscriptions' THEN ARRAY['sealed']
    WHEN 'push_deliveries' THEN ARRAY['lease_token']
    WHEN 'eta_issuer_profiles' THEN ARRAY['client_secret_sealed']
    ELSE NULL
  END;
  IF known IS NOT NULL THEN
    PERFORM public.flow_secret_restrict(target, known);
    RETURN;
  END IF;
  IF NOT fresh THEN
    RETURN;
  END IF;
  SELECT array_agg(a.attname) INTO patterned
    FROM pg_attribute a
   WHERE a.attrelid = target AND a.attnum > 0 AND NOT a.attisdropped
     AND a.attname ~ '(password_hash|token_hash|code_hash|secret|sealed|cipher|lease_token)';
  IF patterned IS NOT NULL THEN
    PERFORM public.flow_secret_restrict(target, patterned);
    FOR col IN
      SELECT a.attname FROM pg_attribute a
       WHERE a.attrelid = target AND a.attname = ANY (patterned)
    LOOP
      EXECUTE format('COMMENT ON COLUMN public.%I.%I IS %L', relname, col.attname,
        'secret: credential material; never expose in API responses, logs or exports');
    END LOOP;
  END IF;
END
$$;

REVOKE ALL ON FUNCTION public.flow_secret_system_ok() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_secret_self_or_system(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_secret_site_ok(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_secret_restrict(regclass, text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_secret_restrict(regclass, text[]) FROM flow_app;
REVOKE ALL ON FUNCTION public.flow_secret_restrict_known(regclass, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_secret_restrict_known(regclass, boolean) FROM flow_app;

-- flow_rls_apply restated from 118 with the secret restriction re-applied
-- after its table grant. "fresh" means the table carried no rls: marker
-- before this call, i.e. the event trigger is classifying a new table.
CREATE OR REPLACE FUNCTION public.flow_rls_apply(target regclass) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  rel record;
  has_site boolean;
  was_fresh boolean;
  ctx text := $e$(coalesce(current_setting('app.user_id', true), '') <> ''
    OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))$e$;
  site_ok text := $e$(site_id IS NULL
    OR coalesce(current_setting('app.site_ids', true), '') = '*'
    OR 'system' = ANY (string_to_array(coalesce(current_setting('app.site_ids', true), ''), ','))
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
  was_fresh := coalesce(obj_description(target::oid), '') NOT LIKE '%rls:%';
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
    -- The grant above is table-level; take the secret columns back out.
    PERFORM public.flow_secret_restrict_known(target, was_fresh);
  END IF;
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

-- The accessors. Every one fails closed (no row / null / false) when the
-- pinned context does not allow it; none raises, so a refused secret read
-- looks exactly like "not there" to the caller, same as RLS.
CREATE OR REPLACE FUNCTION public.flow_auth_by_email(p_email text)
RETURNS TABLE (id uuid, password_hash text, status text, failed_logins int, locked_until timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.id, u.password_hash, u.status, u.failed_logins, u.locked_until
    FROM public.users u
   WHERE lower(u.email) = lower(p_email) AND public.flow_secret_system_ok()
$$;

CREATE OR REPLACE FUNCTION public.flow_password_hash_for(p_user_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.password_hash FROM public.users u
   WHERE u.id = p_user_id AND public.flow_secret_self_or_system(p_user_id)
$$;

CREATE OR REPLACE FUNCTION public.flow_refresh_by_hash(p_token_hash text)
RETURNS TABLE (id uuid, user_id uuid, family_id uuid, expires_at timestamptz, revoked_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.flow_secret_system_ok() THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT r.id, r.user_id, r.family_id, r.expires_at, r.revoked_at
      FROM public.refresh_tokens r
     WHERE r.token_hash = p_token_hash
     FOR UPDATE;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_setup_code_matches(p_code_hash text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT public.flow_secret_system_ok() AND EXISTS (
    SELECT 1 FROM public.setup_code WHERE id = true AND consumed_at IS NULL AND code_hash = p_code_hash)
$$;

CREATE OR REPLACE FUNCTION public.flow_totp_record(p_user_id uuid)
RETURNS TABLE (secret_sealed text, pending_secret_sealed text, pending_expires_at timestamptz,
               enabled_at timestamptz, last_counter bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT t.secret_sealed, t.pending_secret_sealed, t.pending_expires_at, t.enabled_at, t.last_counter
    FROM public.user_totp t
   WHERE t.user_id = p_user_id AND public.flow_secret_self_or_system(p_user_id)
$$;

CREATE OR REPLACE FUNCTION public.flow_totp_confirm(p_user_id uuid, p_counter bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.flow_secret_self_or_system(p_user_id) THEN
    RAISE EXCEPTION 'totp confirm refused: context is neither the account nor system'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public.user_totp
     SET secret_sealed = pending_secret_sealed, pending_secret_sealed = NULL, pending_expires_at = NULL,
         enabled_at = now(), last_counter = p_counter, updated_at = now()
   WHERE user_id = p_user_id;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_totp_spend_recovery(p_user_id uuid, p_code_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE spent int;
BEGIN
  IF NOT public.flow_secret_self_or_system(p_user_id) THEN
    RETURN false;
  END IF;
  UPDATE public.totp_recovery_codes SET used_at = now()
   WHERE user_id = p_user_id AND code_hash = p_code_hash AND used_at IS NULL;
  GET DIAGNOSTICS spent = ROW_COUNT;
  RETURN spent > 0;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_totp_challenge_by_hash(p_token_hash text, p_lock boolean)
RETURNS TABLE (user_id uuid, attempts int, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.flow_secret_system_ok() THEN
    RETURN;
  END IF;
  IF p_lock THEN
    RETURN QUERY SELECT c.user_id, c.attempts, c.expires_at
                   FROM public.totp_login_challenges c WHERE c.token_hash = p_token_hash FOR UPDATE;
  ELSE
    RETURN QUERY SELECT c.user_id, c.attempts, c.expires_at
                   FROM public.totp_login_challenges c WHERE c.token_hash = p_token_hash;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_totp_challenge_fail(p_token_hash text) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n int;
BEGIN
  IF NOT public.flow_secret_system_ok() THEN
    RETURN NULL;
  END IF;
  UPDATE public.totp_login_challenges SET attempts = attempts + 1
   WHERE token_hash = p_token_hash RETURNING attempts INTO n;
  RETURN n;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_totp_challenge_delete(p_token_hash text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF public.flow_secret_system_ok() THEN
    DELETE FROM public.totp_login_challenges WHERE token_hash = p_token_hash;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_webhook_token_workflow(p_token_hash text)
RETURNS TABLE (token_id uuid, workflow_id uuid, status text, archived_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT t.id, t.workflow_id, w.status, w.archived_at
    FROM public.automation_webhook_tokens t
    JOIN public.automation_workflows w ON w.id = t.workflow_id
   WHERE t.token_hash = p_token_hash AND t.revoked_at IS NULL
     AND public.flow_secret_system_ok()
$$;

CREATE OR REPLACE FUNCTION public.flow_push_claim(p_channels text[], p_batch int, p_lease_seconds int)
RETURNS TABLE (delivery_id uuid, lease_token uuid, channel text, subscription_id uuid,
               attempts int, sealed text, notification_id uuid, document_id uuid,
               event text, locale text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.flow_secret_system_ok() THEN
    RETURN;
  END IF;
  RETURN QUERY
  WITH due AS (
    SELECT d.id FROM public.push_deliveries d
     WHERE d.channel = ANY (p_channels)
       AND d.next_attempt_at <= now() AND d.expires_at > now()
       AND (d.status = 'pending' OR (d.status = 'sending' AND (d.lease_until IS NULL OR d.lease_until <= now())))
     ORDER BY d.next_attempt_at, d.created_at
     LIMIT p_batch
     FOR UPDATE SKIP LOCKED
  ),
  claimed AS (
    UPDATE public.push_deliveries d
       SET status = 'sending', attempts = d.attempts + 1, lease_token = gen_random_uuid(),
           lease_until = now() + (p_lease_seconds * interval '1 second'), updated_at = now()
      FROM due WHERE d.id = due.id
    RETURNING d.id, d.lease_token, d.channel, d.subscription_id, d.notification_id, d.attempts
  )
  SELECT c.id, c.lease_token, c.channel, c.subscription_id, c.attempts,
         s.sealed, n.id, n.document_id, n.event, u.locale
    FROM claimed c
    JOIN public.push_subscriptions s ON s.id = c.subscription_id
    JOIN public.notifications n ON n.id = c.notification_id
    JOIN public.users u ON u.id = n.user_id
   ORDER BY c.id;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_push_mark_sent(p_delivery_id uuid, p_lease_token uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF public.flow_secret_system_ok() THEN
    UPDATE public.push_deliveries
       SET status = 'sent', sent_at = now(), last_error = NULL,
           lease_until = NULL, lease_token = NULL, updated_at = now()
     WHERE id = p_delivery_id AND lease_token = p_lease_token;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_push_mark_failed(
  p_delivery_id uuid, p_lease_token uuid, p_code text, p_next_attempt_at timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF public.flow_secret_system_ok() THEN
    UPDATE public.push_deliveries
       SET status = CASE WHEN p_next_attempt_at IS NULL THEN 'dead' ELSE 'pending' END,
           next_attempt_at = COALESCE(p_next_attempt_at, next_attempt_at),
           last_error = p_code, lease_until = NULL, lease_token = NULL, updated_at = now()
     WHERE id = p_delivery_id AND lease_token = p_lease_token;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_eta_client_secret(p_site_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN public.flow_secret_site_ok(p_site_id) THEN p.client_secret_sealed END
    FROM public.eta_issuer_profiles p
   WHERE p.site_id = p_site_id
$$;

DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'flow_auth_by_email(text)', 'flow_password_hash_for(uuid)', 'flow_refresh_by_hash(text)',
    'flow_setup_code_matches(text)', 'flow_totp_record(uuid)', 'flow_totp_confirm(uuid, bigint)',
    'flow_totp_spend_recovery(uuid, text)', 'flow_totp_challenge_by_hash(text, boolean)',
    'flow_totp_challenge_fail(text)', 'flow_totp_challenge_delete(text)',
    'flow_webhook_token_workflow(text)', 'flow_push_claim(text[], int, int)',
    'flow_push_mark_sent(uuid, uuid)', 'flow_push_mark_failed(uuid, uuid, text, timestamptz)',
    'flow_eta_client_secret(uuid)',
    'flow_secret_system_ok()', 'flow_secret_self_or_system(uuid)', 'flow_secret_site_ok(uuid)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', fn);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'flow_app') THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO flow_app', fn);
    END IF;
  END LOOP;
END
$$;

-- Apply the restriction to the tables that exist now.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'refresh_tokens', 'setup_code', 'user_totp', 'totp_recovery_codes',
    'totp_login_challenges', 'automation_webhook_tokens', 'push_subscriptions',
    'push_deliveries', 'eta_issuer_profiles'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      PERFORM public.flow_secret_restrict_known(('public.' || t)::regclass, false);
    END IF;
  END LOOP;
END
$$;

-- Recreate the classify event trigger dropped at the top (same shape as 118).
CREATE OR REPLACE FUNCTION public.flow_rls_classify_new_table() RETURNS event_trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE cmd record;
BEGIN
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
