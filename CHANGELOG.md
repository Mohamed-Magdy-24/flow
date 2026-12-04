# Changelog

## 1.1.0

Security hardening release. Version is the same across the backend, the web app and the mobile app (mobile build 3).

### Security
- The WebSocket no longer carries the access token in its URL. It opens with a single-use ticket (30 seconds) from `POST /api/v1/realtime/ticket`.
- Production refuses to start with a sample, placeholder or low-entropy JWT secret.
- Sign-up no longer reveals which emails already have accounts. The sign-in path takes the same time for unknown emails.
- PDF export keeps the Chrome sandbox on. `CHROME_NO_SANDBOX=true` is an explicit operator opt-out only.
- Users cannot change their own roles. CFO and GM account roles cannot be edited through account routes.
- The last active CFO or GM cannot be removed through access updates.
- Uploads are counted while they stream; oversize files stop at the limit and the partial file is removed.
- Downloads are sent as attachments with a fixed content type, `nosniff` and a SHA-256 header. File names are cleaned to safe ASCII.
- ZIP import errors return a safe message; internal error text is not sent.
- `/me` lists only the caller's own roles and capabilities.
- Proxy trust is an explicit hop count (`trustProxyOption`).
- The mobile app accepts only https servers, except plain http to the emulator's loopback address in the emulator build.

### Build, CI and containers
- Every GitHub Action is pinned to a full commit SHA. The workflow has a read-only token and checkouts do not keep credentials.
- CI runs lint, typecheck, tests, build, a high-severity dependency audit (both packages) and image builds for the backend and web app.
- The PDF export test runs in CI with a Chrome binary (`CHROME_PATH`). Locally it is reported as skipped with the reason when the sandbox cannot start.
- The web image runs as an explicit non-root user. Compose services drop Linux capabilities, use a read-only root filesystem and `no-new-privileges`.
- Dev tooling moved to vitest 5 (backend and web) and vite 8 (web) to clear audit advisories.

### Tests
- Attack-surface tests cover forged, unsigned and expired tokens, CSRF on refresh and logout, refresh-token reuse, CORS against the exact configured allow-list, enumeration, mass assignment, malformed ids and oversize bodies.

### Not in this release
- The Content Security Policy still allows inline styles. Removing that needs a nonce or hash migration and a visual check.
- The workload view has an N+1 query (one lookup per open document). It is correct but slow on large data; a separate change.
- The Chromium version in the backend image is not pinned.
- The mobile sign-in screen does not yet map 429 and 5xx responses to their own messages.
- Mobile Dart code was edited without a Flutter toolchain in this environment and has not been compiled or run here. It needs a build and test on a machine with Flutter.
- Duplicate sign-up does not send an email notice to the existing owner; the attempt is recorded in the audit trail only.
