-- 093: two-factor authentication (TOTP) for sign-in.
--
-- Password-only sign-in was the biggest feature security gap: one leaked password held CFO/GM
-- approval rights. An account may now enroll an authenticator app (RFC 6238 TOTP). The shared
-- secret is never stored in the clear: it is sealed with AES-256-GCM under the same installation
-- key that seals integration secrets, so a database copy alone cannot mint codes.
--
-- Enrollment is two-step: a pending secret is written first and only becomes the live secret when
-- the account proves it can produce a code from it (enabled_at). Recovery codes are single-use
-- and stored only as hashes; the plain codes are shown once, at enrollment.
--
-- A sign-in that passes the password but still owes a code gets a short-lived challenge row,
-- keyed by the hash of the challenge token. The token itself is never stored, the row dies on
-- first success, on expiry, or when its attempts run out.

CREATE TABLE user_totp (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  -- The live secret, sealed. NULL until enrollment is confirmed.
  secret_sealed text,
  -- The secret being enrolled, sealed, and when the offer to confirm it runs out.
  pending_secret_sealed text,
  pending_expires_at timestamptz,
  enabled_at timestamptz,
  -- The newest time step a code was accepted for. A code at or before it is a replay and refused,
  -- so a code read over a shoulder cannot be used twice inside its validity window.
  last_counter bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_totp_enabled_has_secret CHECK (enabled_at IS NULL OR secret_sealed IS NOT NULL),
  CONSTRAINT user_totp_pending_has_expiry CHECK ((pending_secret_sealed IS NULL) = (pending_expires_at IS NULL))
);

CREATE TABLE totp_recovery_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- SHA-256 of the normalized code. The code itself carries enough entropy that a fast hash is
  -- the right store, the same reasoning as refresh tokens.
  code_hash text NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT totp_recovery_codes_unique UNIQUE (user_id, code_hash)
);

CREATE INDEX totp_recovery_codes_user_idx ON totp_recovery_codes (user_id) WHERE used_at IS NULL;

CREATE TABLE totp_login_challenges (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX totp_login_challenges_user_idx ON totp_login_challenges (user_id);
CREATE INDEX totp_login_challenges_expiry_idx ON totp_login_challenges (expires_at);

-- The administrator reset: clearing another person's second factor when they lose their phone.
-- It is its own capability, held by the same roles that reset passwords, and its rules arrive in
-- the same migration that names it (the gate from 073 refuses a capability with no rule).
INSERT INTO access_actions (code, area, requires_rule) VALUES
  ('security.resetTwoFactor', 'security', true)
ON CONFLICT (code) DO UPDATE SET area = EXCLUDED.area, requires_rule = true;

INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note)
SELECT 'cap:security.resetTwoFactor:role:' || v.role_code, 'role', v.role_code, 'security.resetTwoFactor', 'global', 'allow',
       'generated', 'Held by the position role by default'
FROM (VALUES ('cfo'), ('administrator'), ('gm'), ('system_admin')) AS v(role_code)
WHERE NOT EXISTS (SELECT 1 FROM access_rules r WHERE r.code = 'cap:security.resetTwoFactor:role:' || v.role_code);

-- The same holders in each role's default bundle (migration 091): the roles screen edits the
-- bundle and rewrites the generated rules from it, so a capability missing here would vanish
-- from its roles the first time anyone saved one of them.
INSERT INTO role_capabilities (role_code, capability) VALUES
  ('cfo', 'security.resetTwoFactor'),
  ('administrator', 'security.resetTwoFactor'),
  ('gm', 'security.resetTwoFactor'),
  ('system_admin', 'security.resetTwoFactor')
ON CONFLICT DO NOTHING;
