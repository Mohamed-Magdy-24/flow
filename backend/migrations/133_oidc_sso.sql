-- 133: single sign-on (OIDC authorization code + PKCE, suggestion #58).
--
-- Off by default and operator-configured (OIDC_* environment, see
-- docs/SSO_OIDC.md): this migration only prepares storage, it enables
-- nothing. Two tables:
--
-- * oidc_identities binds a provider subject (issuer + sub) to the Flow
--   account it first linked to. Linking happens only when the provider
--   asserts a verified email that matches an existing active account —
--   SSO never creates an account and never grants a role. After the
--   first link the subject is the identity: a later sign-in whose email
--   now matches a different account is refused, so an email change at
--   the provider cannot move a sign-in onto somebody else.
-- * oidc_login_transactions is one in-flight sign-in: the state and the
--   browser/app binding are stored only as hashes, the PKCE verifier is
--   sealed with the installation key (AES-256-GCM, as TOTP secrets are),
--   and the row is single-use — the callback claims it atomically
--   (pending -> exchanging) before the code is exchanged, so the same
--   state can never be presented twice. A finished mobile sign-in waits
--   here as ready/failed for the app to claim with its binding secret;
--   the session itself is issued at claim time, never stored.
--
-- The hash/sealed columns leave flow_app's SELECT reach (the 119/121/122
-- pattern): reads and state transitions go through the SECURITY DEFINER
-- accessors below, which answer only under the system context the
-- unauthenticated sign-in routes run as. RLS classification (118) is
-- applied by the classify trigger on CREATE TABLE.

CREATE TABLE oidc_identities (
  issuer text NOT NULL,
  subject text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- The verified email that made the link, kept for the audit trail.
  email_at_link text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz,
  PRIMARY KEY (issuer, subject),
  -- One provider identity per account per issuer, and vice versa.
  UNIQUE (issuer, user_id)
);

CREATE TABLE oidc_login_transactions (
  state_hash text PRIMARY KEY,
  binding_hash text NOT NULL,
  client_kind text NOT NULL CHECK (client_kind IN ('web', 'mobile')),
  nonce text NOT NULL,
  code_verifier_sealed text NOT NULL,
  remember_me boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'exchanging', 'ready', 'failed')),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  outcome text CHECK (outcome IN ('session', 'two_factor')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT oidc_tx_ready_is_complete
    CHECK ((status = 'ready') = (user_id IS NOT NULL AND outcome IS NOT NULL))
);

CREATE INDEX oidc_login_transactions_binding_idx ON oidc_login_transactions (binding_hash);
CREATE INDEX oidc_login_transactions_expiry_idx ON oidc_login_transactions (expires_at);
CREATE INDEX oidc_identities_user_idx ON oidc_identities (user_id);

COMMENT ON COLUMN oidc_login_transactions.state_hash IS
  'secret: hash of the OIDC state value; never expose in API responses, logs or exports';
COMMENT ON COLUMN oidc_login_transactions.binding_hash IS
  'secret: hash of the browser/app binding secret; never expose in API responses, logs or exports';
COMMENT ON COLUMN oidc_login_transactions.nonce IS
  'secret: OIDC nonce for this sign-in; never expose in API responses, logs or exports';
COMMENT ON COLUMN oidc_login_transactions.code_verifier_sealed IS
  'secret: sealed PKCE code verifier; never expose in API responses, logs or exports';

-- Restate 122's restricted set with the transaction columns added, so
-- flow_rls_apply re-applies the restriction after any later ALTER TABLE
-- instead of re-granting SELECT on them.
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
    WHEN 'oidc_login_transactions' THEN ARRAY['state_hash', 'binding_hash', 'nonce', 'code_verifier_sealed']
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

-- The classify trigger already ran on CREATE TABLE with the old known
-- set (the patterned match caught code_verifier_sealed only); apply the
-- full restriction now that the new known set is in place.
SELECT public.flow_secret_restrict_known('public.oidc_login_transactions'::regclass, false);

-- Atomically claim a pending transaction for its one callback. A second
-- presentation of the same state, an expired row, or a non-system caller
-- gets no row: the sign-in is refused either way.
CREATE OR REPLACE FUNCTION public.flow_oidc_transaction_claim(p_state_hash text)
RETURNS TABLE (client_kind text, nonce text, code_verifier_sealed text,
               remember_me boolean, binding_hash text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.flow_secret_system_ok() THEN
    RETURN;
  END IF;
  RETURN QUERY
    UPDATE public.oidc_login_transactions t
       SET status = 'exchanging'
     WHERE t.state_hash = p_state_hash AND t.status = 'pending' AND t.expires_at > now()
    RETURNING t.client_kind, t.nonce, t.code_verifier_sealed, t.remember_me, t.binding_hash;
END
$$;

-- Park a finished mobile sign-in for the app to claim, or record its
-- failure so the app stops waiting. Only the claiming callback may move
-- the row out of 'exchanging', and only once.
CREATE OR REPLACE FUNCTION public.flow_oidc_transaction_finish(
  p_state_hash text, p_status text, p_user_id uuid, p_outcome text, p_expires_at timestamptz)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n int;
BEGIN
  IF NOT public.flow_secret_system_ok() OR p_status NOT IN ('ready', 'failed') THEN
    RETURN false;
  END IF;
  UPDATE public.oidc_login_transactions
     SET status = p_status, user_id = p_user_id, outcome = p_outcome, expires_at = p_expires_at
   WHERE state_hash = p_state_hash AND status = 'exchanging';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END
$$;

CREATE OR REPLACE FUNCTION public.flow_oidc_transaction_delete(p_state_hash text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF public.flow_secret_system_ok() THEN
    DELETE FROM public.oidc_login_transactions WHERE state_hash = p_state_hash;
  END IF;
END
$$;

-- The mobile claim: a ready/failed row is taken (deleted) by the one
-- caller presenting the binding secret; a still-pending row only reports
-- its status so the app keeps waiting. Expired rows answer nothing.
CREATE OR REPLACE FUNCTION public.flow_oidc_claim_take(p_binding_hash text)
RETURNS TABLE (status text, user_id uuid, outcome text, remember_me boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.flow_secret_system_ok() THEN
    RETURN;
  END IF;
  RETURN QUERY
    DELETE FROM public.oidc_login_transactions t
     WHERE t.binding_hash = p_binding_hash AND t.client_kind = 'mobile'
       AND t.status IN ('ready', 'failed') AND t.expires_at > now()
    RETURNING t.status, t.user_id, t.outcome, t.remember_me;
  IF FOUND THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT t.status, NULL::uuid, NULL::text, t.remember_me
      FROM public.oidc_login_transactions t
     WHERE t.binding_hash = p_binding_hash AND t.client_kind = 'mobile'
       AND t.expires_at > now();
END
$$;

-- Opportunistic cleanup, run when a sign-in starts: dead transactions
-- never accumulate and no new sweep job is needed for a minutes-lived row.
CREATE OR REPLACE FUNCTION public.flow_oidc_purge_expired() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n int;
BEGIN
  IF NOT public.flow_secret_system_ok() THEN
    RETURN 0;
  END IF;
  DELETE FROM public.oidc_login_transactions WHERE expires_at <= now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END
$$;

REVOKE ALL ON FUNCTION public.flow_oidc_transaction_claim(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_oidc_transaction_finish(text, text, uuid, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_oidc_transaction_delete(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_oidc_claim_take(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.flow_oidc_purge_expired() FROM PUBLIC;
