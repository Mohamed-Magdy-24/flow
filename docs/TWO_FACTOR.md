# Two-step verification (TOTP)

An account can require a code from an authenticator app (RFC 6238 TOTP) as well as its
password at sign-in. It is opt-in per account: **Account settings → Security → Two-step
verification**. The same account then owes a code on the web and in the mobile app.

## How it works

- **Enrollment** asks for the password again, shows a QR code (and the key, for typing by
  hand), and only turns on when a code from the pending secret is confirmed. An unconfirmed
  enrollment expires (`TOTP_ENROLLMENT_TTL_MINUTES`) and never affects sign-in.
- **The secret is sealed at rest** with AES-256-GCM under the same installation key that
  seals integration secrets (`INTEGRATION_SECRET_KEY` / its key file). A database copy alone
  cannot mint codes. Losing that key means enrolled accounts must be reset by an
  administrator (below) and enroll again — back the key up with the database.
- **Sign-in** is two steps when 2FA is on. The password step returns a short-lived
  challenge token (`TOTP_CHALLENGE_TTL_SECONDS`, stored hashed, single-use, at most
  `TOTP_CHALLENGE_MAX_ATTEMPTS` codes) and **no session**. The code step
  (`POST /auth/login/totp`) issues the session. A wrong code counts against the same
  lockout counters as a wrong password.
- **Replay is refused**: the newest accepted time step is stored, and a code at or before
  it never works again, even inside its validity window. Codes one step either side of now
  verify, for phone clocks that drift (`TOTP_WINDOW_STEPS`).
- **Recovery codes**: `TOTP_RECOVERY_CODE_COUNT` single-use codes are shown once at
  enrollment (and when regenerated). Only their SHA-256 hashes are stored. Using one is
  written to the audit log with how many are left.
- **Turning it off** takes the password and a live code (or a recovery code) and ends
  every other session. Regenerating recovery codes takes the same proof and kills the old
  set in the same write.

## Administrator reset (lost phone)

**Settings → Users → Reset two-step verification**, gated by the
`security.resetTwoFactor` capability (CFO, Administrator, GM, System Admin by default).
The same fences as a password reset apply: never your own account, never a top approver
(CFO/GM — they use a recovery code, or another top approver's help outside this screen),
only accounts inside your scope. The reset clears the authenticator and recovery codes,
ends every session of the account, and is audit-logged (`admin_reset_totp`). The password
is untouched; the person signs in with it and enrolls again.

A password reset deliberately does **not** clear 2FA: the two are separate proofs, and
clearing both on one action would make a single compromised administrator session enough
to take an account over completely. A person who lost both needs both resets.

## Configuration

All values live in the environment (see `.env.example`): `TOTP_ISSUER` (the name
authenticator apps show), `TOTP_DIGITS`, `TOTP_PERIOD_SECONDS`, `TOTP_WINDOW_STEPS`,
`TOTP_SECRET_BYTES`, `TOTP_ENROLLMENT_TTL_MINUTES`, `TOTP_CHALLENGE_TTL_SECONDS`,
`TOTP_CHALLENGE_MAX_ATTEMPTS`, `TOTP_RECOVERY_CODE_COUNT`. Digits and period default to
the values every authenticator assumes (6 / 30s); they are configurable so the otpauth URI
and the verifier can never disagree.

## Audit actions

`enable_totp`, `disable_totp`, `regenerate_recovery_codes`, `totp_recovery_code_used`,
`totp_challenge_exhausted`, `admin_reset_totp`.
