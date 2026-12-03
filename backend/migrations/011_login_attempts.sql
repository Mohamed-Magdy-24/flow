-- Failed-login counters move off the user row and are keyed by (email, client address).
-- One attacker can no longer lock a real user out from other addresses, and a locked
-- pair gets the same response as a wrong password, so account existence is not revealed.
CREATE TABLE login_attempts (
  attempt_key text PRIMARY KEY,
  failures int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX login_attempts_locked_idx ON login_attempts (locked_until) WHERE locked_until IS NOT NULL;
