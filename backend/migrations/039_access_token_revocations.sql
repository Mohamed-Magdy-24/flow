-- Sign-out cuts access straight away: each refresh row remembers the id and expiry of the access token it was issued with,
-- and a revoked access token id is kept until that token would have expired on its own.
ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS access_jti text;
ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS access_expires_at timestamptz;

CREATE TABLE IF NOT EXISTS revoked_access_tokens (
  jti text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS revoked_access_tokens_expires_idx ON revoked_access_tokens (expires_at);
