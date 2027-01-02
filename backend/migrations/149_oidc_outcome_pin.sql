-- 149: an SSO sign-in that still owes the second step stores what that step is called.
--
-- 133 wrote 'two_factor' for a sign-in waiting on an authenticator code. The second step is a PIN
-- now (148), so the stored value says so, and the check follows it. Rows written under the old name
-- are rewritten first, so no waiting transaction is lost.
UPDATE oidc_login_transactions SET outcome = 'pin' WHERE outcome = 'two_factor';

ALTER TABLE oidc_login_transactions DROP CONSTRAINT IF EXISTS oidc_login_transactions_outcome_check;
ALTER TABLE oidc_login_transactions ADD CONSTRAINT oidc_login_transactions_outcome_check
  CHECK (outcome IN ('session', 'pin'));
