-- Set by an administrator's password reset (a temporary password). While true, the account can only
-- read its own profile and change its password; the flag is cleared by the change.
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false;
