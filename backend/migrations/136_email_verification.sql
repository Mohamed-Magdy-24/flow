-- 136: email verification for local accounts.
--
-- Until now a local account existed as soon as it was created and nothing
-- proved the address belonged to the person holding it. This adds the two
-- pieces such a proof needs and nothing else:
--
-- * users.email_verified_at — when the address was proved. NULL means not
--   proved yet. The migration is deliberately generous to accounts that
--   already exist: every one of them is stamped as verified at its own
--   creation time, because they were created under the old rules and must
--   never be locked out by a rule that arrived later. The same stamp is what
--   an administrator-created account gets when it is created: an administrator
--   vouches for that address, and the account is not left unable to sign in
--   waiting for mail the installation may not even be able to send.
--
-- * email_verification_tokens — one row per issued proof. The token itself is
--   never stored: only its SHA-256 digest, so a copy of the table cannot be
--   replayed. Each row names the address it was issued for, expires, and is
--   single-use (used_at is set atomically when it is spent). Resends are
--   counted on the row's user so the endpoint can rate limit them without a
--   second table, and the count is reset when a new token is issued after the
--   window.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;

-- Accounts that already existed were created under the old rules.
UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL;

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- The address the proof was issued for. If the account's email changes
  -- before the link is used, the token no longer matches and is refused.
  email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN email_verification_tokens.token_hash IS
  'secret: SHA-256 digest of the emailed token; the token itself is never stored. The application must compare it, so it stays readable to the runtime role and is never returned in any API response, log or export';

CREATE INDEX IF NOT EXISTS email_verification_tokens_user ON email_verification_tokens(user_id, created_at DESC);

-- One row per account, so a resend is a single upsert and the rate limit reads
-- one row instead of counting the whole table.
CREATE TABLE IF NOT EXISTS email_verification_sends (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  sent_in_window integer NOT NULL DEFAULT 0,
  last_sent_at timestamptz
);
