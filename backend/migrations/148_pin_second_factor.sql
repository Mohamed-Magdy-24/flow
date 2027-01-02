-- 148: the second factor is a PIN the person sets himself, and the authenticator is gone.
--
-- His order of 2027-01-02: two-step verification is a PIN, set from the account screen and typed at
-- sign-in. No authenticator app, no code from a device, no email. So the TOTP secret, the recovery
-- codes and their challenge table are removed in the same migration that adds the PIN, and nothing
-- in the schema keeps a path back to them.
--
-- The PIN is six digits, so it is stored the way a password is: a slow hash in the credential path,
-- never sealed and never readable back. What makes six digits safe is the lock: repeated wrong
-- attempts stop sign-in for a window, and the row below is where both the count and the window live.

CREATE TABLE user_pins (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  -- A hash from the installation's password hasher. Never the digits themselves.
  pin_hash text NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0,
  -- Set when the attempts run out; sign-in with the PIN is refused until it passes.
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- A sign-in that passed the password and still owes the PIN gets a short-lived challenge row,
-- keyed by the hash of the token handed to the client. The token itself is never stored, and the
-- row dies on first success, on expiry, or when its attempts run out.
CREATE TABLE pin_login_challenges (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX pin_login_challenges_user_idx ON pin_login_challenges (user_id);
CREATE INDEX pin_login_challenges_expiry_idx ON pin_login_challenges (expires_at);

-- The record accessor answers only for the account itself or the system, the shape migration 119
-- gave the sealed-secret tables: the repository reads through it, so a policy on the table cannot
-- hand the hash to anyone else.
CREATE OR REPLACE FUNCTION public.flow_pin_record(p_user_id uuid)
RETURNS TABLE (pin_hash text, failed_attempts integer, locked_until timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT p.pin_hash, p.failed_attempts, p.locked_until
    FROM public.user_pins p
   WHERE p.user_id = p_user_id AND public.flow_secret_self_or_system(p_user_id)
$$;

CREATE OR REPLACE FUNCTION public.flow_pin_set(p_user_id uuid, p_pin_hash text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.flow_secret_self_or_system(p_user_id) THEN
    RAISE EXCEPTION 'pin set refused: context is neither the account nor system'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  INSERT INTO public.user_pins (user_id, pin_hash) VALUES (p_user_id, p_pin_hash)
  ON CONFLICT (user_id) DO UPDATE
    SET pin_hash = EXCLUDED.pin_hash, failed_attempts = 0, locked_until = NULL, updated_at = now();
END
$$;

CREATE OR REPLACE FUNCTION public.flow_pin_clear(p_user_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.flow_secret_self_or_system(p_user_id) THEN
    RAISE EXCEPTION 'pin clear refused: context is neither the account nor system'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  DELETE FROM public.user_pins WHERE user_id = p_user_id;
  DELETE FROM public.pin_login_challenges WHERE user_id = p_user_id;
END
$$;

-- One wrong PIN: count it, and when the count reaches the limit set the window in the same write so
-- two requests racing each other cannot both read the old count.
CREATE OR REPLACE FUNCTION public.flow_pin_fail(p_user_id uuid, p_max_attempts integer, p_lock_minutes integer)
RETURNS TABLE (failed_attempts integer, locked_until timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE counted integer; until timestamptz;
BEGIN
  IF NOT public.flow_secret_self_or_system(p_user_id) THEN
    RAISE EXCEPTION 'pin failure refused: context is neither the account nor system'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public.user_pins p
     SET failed_attempts = p.failed_attempts + 1,
         locked_until = CASE WHEN p.failed_attempts + 1 >= p_max_attempts
                             THEN now() + make_interval(mins => p_lock_minutes)
                             ELSE p.locked_until END,
         updated_at = now()
   WHERE p.user_id = p_user_id
  RETURNING p.failed_attempts, p.locked_until INTO counted, until;
  RETURN QUERY SELECT counted, until;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_pin_clear_failures(p_user_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.flow_secret_self_or_system(p_user_id) THEN
    RAISE EXCEPTION 'pin reset refused: context is neither the account nor system'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public.user_pins SET failed_attempts = 0, locked_until = NULL, updated_at = now()
   WHERE user_id = p_user_id;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_pin_challenge_by_hash(p_token_hash text, p_lock boolean)
RETURNS TABLE (user_id uuid, attempts integer, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF p_lock THEN
    RETURN QUERY
      SELECT c.user_id, c.attempts, c.expires_at
        FROM public.pin_login_challenges c
       WHERE c.token_hash = p_token_hash
       FOR UPDATE;
  ELSE
    RETURN QUERY
      SELECT c.user_id, c.attempts, c.expires_at
        FROM public.pin_login_challenges c
       WHERE c.token_hash = p_token_hash;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_pin_challenge_fail(p_token_hash text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE counted integer;
BEGIN
  UPDATE public.pin_login_challenges SET attempts = attempts + 1
   WHERE token_hash = p_token_hash
  RETURNING attempts INTO counted;
  RETURN COALESCE(counted, 0);
END
$$;

CREATE OR REPLACE FUNCTION public.flow_pin_challenge_delete(p_token_hash text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  DELETE FROM public.pin_login_challenges WHERE token_hash = p_token_hash;
END
$$;

-- The known restricted set (119) names the credential column of each table by hand, so the PIN's
-- tables are registered there before anything reads them: without this the new hash would be
-- readable by the runtime role, which is exactly what the secret-column work exists to prevent.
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
    WHEN 'user_pins' THEN ARRAY['pin_hash']
    WHEN 'pin_login_challenges' THEN ARRAY['token_hash']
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

REVOKE ALL ON FUNCTION public.flow_secret_restrict_known(regclass, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_secret_restrict_known(regclass, boolean) FROM flow_app;

-- The tables are reachable only through the accessors above.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['user_pins', 'pin_login_challenges']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      PERFORM public.flow_secret_restrict_known(('public.' || t)::regclass, false);
    END IF;
  END LOOP;
END
$$;

DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'flow_pin_record(uuid)', 'flow_pin_set(uuid, text)', 'flow_pin_clear(uuid)',
    'flow_pin_fail(uuid, integer, integer)', 'flow_pin_clear_failures(uuid)',
    'flow_pin_challenge_by_hash(text, boolean)', 'flow_pin_challenge_fail(text)',
    'flow_pin_challenge_delete(text)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', fn);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'flow_app') THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO flow_app', fn);
    END IF;
  END LOOP;
END
$$;

-- The authenticator goes, whole: its functions first, then the tables they read.
DROP FUNCTION IF EXISTS public.flow_totp_record(uuid);
DROP FUNCTION IF EXISTS public.flow_totp_confirm(uuid, bigint);
DROP FUNCTION IF EXISTS public.flow_totp_spend_recovery(uuid, text);
DROP FUNCTION IF EXISTS public.flow_totp_challenge_by_hash(text, boolean);
DROP FUNCTION IF EXISTS public.flow_totp_challenge_fail(text);
DROP FUNCTION IF EXISTS public.flow_totp_challenge_delete(text);
DROP TABLE IF EXISTS totp_login_challenges;
DROP TABLE IF EXISTS totp_recovery_codes;
DROP TABLE IF EXISTS user_totp;
