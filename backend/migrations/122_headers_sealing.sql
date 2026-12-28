-- Header sealing: integration_endpoints.headers / integration_sources.headers
-- (060/067) may carry Authorization tokens or API keys and stayed readable
-- by flow_app after 119/121 sealed secret_cipher beside them. The whole map
-- is now sealed by the application with INTEGRATION_SECRET_KEY (AES-256-GCM,
-- the existing IntegrationSecret mechanism) into headers_cipher; `headers`
-- keeps only names with masked values. Both columns leave flow_app's SELECT
-- reach (write-only), reads go through SECURITY DEFINER accessors that
-- re-check the pinned context and fail closed, and a trigger refuses any
-- plaintext header write back, whoever the writer is. Existing plaintext
-- cannot be encrypted by SQL (the key never enters the database): pre-122
-- rows keep plaintext with a null cipher until the application seals them
-- on first read or via the dispatch sweep (flow_legacy_header_rows), and
-- until then are unreachable by flow_app SELECT and by every DTO.
-- Restate 121's restricted set with header columns added, so flow_rls_apply
-- (the classify trigger) re-applies it after the ALTERs below and any later one.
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
    WHEN 'integration_endpoints' THEN ARRAY['secret_cipher', 'headers', 'headers_cipher']
    WHEN 'integration_sources' THEN ARRAY['secret_cipher', 'headers', 'headers_cipher']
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
ALTER TABLE public.integration_endpoints ADD COLUMN IF NOT EXISTS headers_cipher text;
ALTER TABLE public.integration_sources ADD COLUMN IF NOT EXISTS headers_cipher text;
-- No plaintext header value may be written back, by the application, a
-- future code path, or a direct UPDATE as flow_app. `headers` holds
-- names mapped to the mask; the values live only inside headers_cipher.
-- A legacy row is untouched by this trigger until its headers change,
-- which is exactly the application's seal-on-read update.
CREATE OR REPLACE FUNCTION public.flow_headers_no_plaintext() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF jsonb_typeof(NEW.headers) <> 'object' THEN
    RAISE EXCEPTION 'headers must be a JSON object of masked header names'
      USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_each_text(NEW.headers) AS h(name, value)
     WHERE h.value <> '•••'
  ) THEN
    RAISE EXCEPTION 'plaintext header values are refused: seal them into headers_cipher and store masked names'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.flow_headers_no_plaintext() FROM PUBLIC;
DROP TRIGGER IF EXISTS flow_headers_no_plaintext ON public.integration_endpoints;
CREATE TRIGGER flow_headers_no_plaintext
  BEFORE INSERT OR UPDATE OF headers, headers_cipher ON public.integration_endpoints
  FOR EACH ROW EXECUTE FUNCTION public.flow_headers_no_plaintext();
DROP TRIGGER IF EXISTS flow_headers_no_plaintext ON public.integration_sources;
CREATE TRIGGER flow_headers_no_plaintext
  BEFORE INSERT OR UPDATE OF headers, headers_cipher ON public.integration_sources
  FOR EACH ROW EXECUTE FUNCTION public.flow_headers_no_plaintext();
-- Accessors: cipher plus the stored names map in one jsonb, or NULL when
-- the pinned context may not use this connection's credentials. The
-- reach mirrors the secret_cipher accessors in 121 exactly.
CREATE OR REPLACE FUNCTION public.flow_endpoint_headers_sealed(p_endpoint_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN public.flow_secret_system_ok()
                OR e.owner_user_id::text = coalesce(current_setting('app.user_id', true), '')
                OR i.owner_user_id::text = coalesce(current_setting('app.user_id', true), '')
              THEN jsonb_build_object('cipher', e.headers_cipher, 'stored', e.headers) END
    FROM public.integration_endpoints e
    JOIN public.integrations i ON i.id = e.integration_id
   WHERE e.id = p_endpoint_id
$$;
CREATE OR REPLACE FUNCTION public.flow_source_headers_sealed(p_source_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN public.flow_secret_connection_ok(s.integration_id)
              THEN jsonb_build_object('cipher', s.headers_cipher, 'stored', s.headers) END
    FROM public.integration_sources s
   WHERE s.id = p_source_id
$$;
-- Legacy rows awaiting the application's sealing sweep. Ids only, never
-- values, and system context only, like the dispatch sweep that calls it.
CREATE OR REPLACE FUNCTION public.flow_legacy_header_rows(p_limit int)
RETURNS TABLE (kind text, id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT kind, id FROM (
    SELECT 'integration_endpoints'::text AS kind, e.id, e.created_at
      FROM public.integration_endpoints e
     WHERE e.headers_cipher IS NULL AND e.headers <> '{}'::jsonb
    UNION ALL
    SELECT 'integration_sources'::text, s.id, s.created_at
      FROM public.integration_sources s
     WHERE s.headers_cipher IS NULL AND s.headers <> '{}'::jsonb
  ) legacy
   WHERE public.flow_secret_system_ok()
   ORDER BY created_at
   LIMIT greatest(coalesce(p_limit, 100), 0)
$$;
-- Seal one legacy row in place. Definer because the guard reads
-- headers_cipher, which flow_app may not SELECT; the context check
-- mirrors the accessors, and a row already sealed is left alone, so
-- racing sealers cannot overwrite each other's (or a newer) cipher.
CREATE OR REPLACE FUNCTION public.flow_seal_legacy_headers(
  p_kind text, p_id uuid, p_stored jsonb, p_cipher text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n int;
BEGIN
  IF p_kind = 'integration_endpoints' THEN
    UPDATE public.integration_endpoints e SET headers = p_stored, headers_cipher = p_cipher, updated_at = now()
      FROM public.integrations i
     WHERE e.id = p_id AND i.id = e.integration_id AND e.headers_cipher IS NULL
       AND (public.flow_secret_system_ok()
         OR e.owner_user_id::text = coalesce(current_setting('app.user_id', true), '')
         OR i.owner_user_id::text = coalesce(current_setting('app.user_id', true), ''));
  ELSIF p_kind = 'integration_sources' THEN
    UPDATE public.integration_sources s SET headers = p_stored, headers_cipher = p_cipher, updated_at = now()
     WHERE s.id = p_id AND s.headers_cipher IS NULL
       AND public.flow_secret_connection_ok(s.integration_id);
  ELSE
    RETURN false;
  END IF;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END
$$;
DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'flow_endpoint_headers_sealed(uuid)', 'flow_source_headers_sealed(uuid)',
    'flow_legacy_header_rows(int)', 'flow_seal_legacy_headers(text, uuid, jsonb, text)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', fn);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'flow_app') THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO flow_app', fn);
    END IF;
  END LOOP;
END
$$;
-- Apply the restriction now (the ALTERs above already re-applied it via
-- the classify trigger; this covers installs where that trigger is not
-- installed because the migrator is not a superuser).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['integration_endpoints', 'integration_sources']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      PERFORM public.flow_secret_restrict_known(('public.' || t)::regclass, false);
      EXECUTE format('COMMENT ON COLUMN public.%I.headers IS %L', t,
        'secret: masked header names only; values are sealed in headers_cipher, never expose in API responses, logs or exports');
      EXECUTE format('COMMENT ON COLUMN public.%I.headers_cipher IS %L', t,
        'secret: sealed configured headers; never expose in API responses, logs or exports');
    END IF;
  END LOOP;
END
$$;
