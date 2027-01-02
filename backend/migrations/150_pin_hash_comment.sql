-- 150: the PIN hash carries the marker the secret-column guard looks for.
--
-- 148 registered user_pins.pin_hash in the known-columns list, which takes the privilege away
-- through flow_secret_restrict. The comment that marks a column as credential material is only
-- written by the fresh-table branch of that function, so a registered table needs it said here.
-- rls-completion.test.ts fails any secret-shaped column without it, which is how this surfaced.
COMMENT ON COLUMN public.user_pins.pin_hash IS
  'secret: credential material; never expose in API responses, logs or exports';
