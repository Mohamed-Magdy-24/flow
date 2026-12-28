-- Secret columns, second slice: the four application-read credential
-- columns migration 119 deliberately left readable now leave the runtime
-- role's SELECT reach, because their readers have moved behind the
-- SECURITY DEFINER accessors below:
--   integration_tokens.token_hash       (webhook receipt)
--   integration_endpoints.secret_cipher (dispatch, connection test)
--   integration_sources.secret_cipher   (OData source load)
--   portal_connections.secret_cipher    (portal sign-in)
-- Same shape as 119: flow_app keeps SELECT on every non-secret column,
-- INSERT/UPDATE/DELETE stay (write-only secrets), and each accessor
-- re-checks the pinned tenant context and fails closed (null / no row),
-- so knowing an id is not enough to pull a secret out of an ordinary
-- authenticated request for somebody else:
--   * the token-hash lookup needs the explicit system context (the
--     unauthenticated webhook route runs as system, like auth);
--   * an endpoint secret needs system (the dispatch sweep) or the
--     connection's owner pinned (the owner's connection test);
--   * a source secret needs system (paper push / sweeps), the owner
--     pinned, or a live share on a company connection matching the
--     pinned account, role or factory -- exactly the reach
--     assertUsable already grants for browsing through that source;
--   * a portal secret needs system or its own account pinned.
-- The has_secret accessors answer presence without returning cipher
-- text, so list/detail DTOs never carry the secret column at all.
--
-- The automation webhook secret lives inside automation_versions
-- .definition jsonb, which cannot be column-revoked (the board itself
-- is read by its editors); it is sealed with INTEGRATION_SECRET_KEY on
-- save and redacted from the detail DTO in the application layer, and
-- the column is registered below so it cannot land unclassified.

-- Restate the known restricted set from 119 with the four application
-- columns added, so flow_rls_apply (the classify trigger) re-applies
-- the restriction after any later ALTER TABLE instead of re-granting.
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
    WHEN 'integration_tokens' THEN ARRAY['token_hash']
    WHEN 'integration_endpoints' THEN ARRAY['secret_cipher']
    WHEN 'integration_sources' THEN ARRAY['secret_cipher']
    WHEN 'portal_connections' THEN ARRAY['secret_cipher']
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
REVOKE ALL ON FUNCTION public.flow_secret_restrict_known(regclass, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_secret_restrict_known(regclass, boolean) FROM flow_app;

-- May the pinned context use this connection's stored credential?
-- System, the owner, or a live share on a company (site-less)
-- connection naming the pinned account, one of its roles, or a factory
-- inside its pinned site scope. A share on a factory-bound personal
-- link grants nothing, mirroring assertUsable.
CREATE OR REPLACE FUNCTION public.flow_secret_connection_ok(p_integration_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT public.flow_secret_system_ok()
      OR EXISTS (
        SELECT 1 FROM public.integrations i
         WHERE i.id = p_integration_id
           AND (i.owner_user_id::text = coalesce(current_setting('app.user_id', true), '')
             OR (i.site_id IS NULL AND EXISTS (
               SELECT 1 FROM public.integration_shares s
                WHERE s.integration_id = i.id AND s.revoked_at IS NULL
                  AND ((s.subject_kind = 'user'
                        AND s.subject_user_id::text = coalesce(current_setting('app.user_id', true), ''))
                    OR (s.subject_kind = 'role'
                        AND s.subject_role = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))
                    OR (s.subject_kind = 'site'
                        AND public.flow_secret_site_ok(s.subject_site_id))))))
      )
$$;

-- Webhook receipt: the hash is matched inside the accessor and never
-- returned. System context only, like the auth lookups in 119.
CREATE OR REPLACE FUNCTION public.flow_integration_token_by_hash(p_token_hash text)
RETURNS TABLE (token_id uuid, integration_id uuid, token_owner uuid, token_revoked_at timestamptz,
               enabled boolean, revoked_at timestamptz, revoked_reason text,
               owner_user_id uuid, site_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT t.id, t.integration_id, t.owner_user_id, t.revoked_at,
         i.enabled, i.revoked_at, i.revoked_reason, i.owner_user_id, i.site_id
    FROM public.integration_tokens t
    JOIN public.integrations i ON i.id = t.integration_id
   WHERE t.token_hash = p_token_hash AND public.flow_secret_system_ok()
$$;

CREATE OR REPLACE FUNCTION public.flow_endpoint_secret_cipher(p_endpoint_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN public.flow_secret_system_ok()
                OR e.owner_user_id::text = coalesce(current_setting('app.user_id', true), '')
                OR i.owner_user_id::text = coalesce(current_setting('app.user_id', true), '')
              THEN e.secret_cipher END
    FROM public.integration_endpoints e
    JOIN public.integrations i ON i.id = e.integration_id
   WHERE e.id = p_endpoint_id
$$;

CREATE OR REPLACE FUNCTION public.flow_endpoint_has_secret(p_endpoint_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce((
    SELECT e.secret_cipher IS NOT NULL
      FROM public.integration_endpoints e
      JOIN public.integrations i ON i.id = e.integration_id
     WHERE e.id = p_endpoint_id
       AND (public.flow_secret_system_ok()
         OR e.owner_user_id::text = coalesce(current_setting('app.user_id', true), '')
         OR i.owner_user_id::text = coalesce(current_setting('app.user_id', true), ''))
  ), false)
$$;

CREATE OR REPLACE FUNCTION public.flow_source_secret_cipher(p_source_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN public.flow_secret_connection_ok(s.integration_id)
              THEN s.secret_cipher END
    FROM public.integration_sources s
   WHERE s.id = p_source_id
$$;

CREATE OR REPLACE FUNCTION public.flow_source_has_secret(p_source_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce((
    SELECT s.secret_cipher IS NOT NULL
      FROM public.integration_sources s
     WHERE s.id = p_source_id AND public.flow_secret_connection_ok(s.integration_id)
  ), false)
$$;

CREATE OR REPLACE FUNCTION public.flow_portal_secret_cipher(p_connection_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN public.flow_secret_self_or_system(c.owner_user_id)
              THEN c.secret_cipher END
    FROM public.portal_connections c
   WHERE c.id = p_connection_id
$$;

DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'flow_secret_connection_ok(uuid)', 'flow_integration_token_by_hash(text)',
    'flow_endpoint_secret_cipher(uuid)', 'flow_endpoint_has_secret(uuid)',
    'flow_source_secret_cipher(uuid)', 'flow_source_has_secret(uuid)',
    'flow_portal_secret_cipher(uuid)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', fn);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'flow_app') THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO flow_app', fn);
    END IF;
  END LOOP;
END
$$;

-- Apply the restriction to the four tables now.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'integration_tokens', 'integration_endpoints',
    'integration_sources', 'portal_connections'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      PERFORM public.flow_secret_restrict_known(('public.' || t)::regclass, false);
    END IF;
  END LOOP;
END
$$;

-- Register the webhook secret inside the definition jsonb.
DO $$
BEGIN
  IF to_regclass('public.automation_versions') IS NOT NULL THEN
    COMMENT ON COLUMN public.automation_versions.definition IS
      'secret: webhook node config secret is sealed credential material; never expose in API responses, logs or exports';
  END IF;
END
$$;
