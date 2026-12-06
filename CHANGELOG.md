# Changelog

## 1.2.0

Hardening release from a full security, reliability and design review. Version is the same across the backend, the web app and the mobile app (mobile build 6).

### Security
- Sign-up keeps the session for the current run only unless the client asks to remember it (remember-me is opt-in).
- Sign-in and request limits have safe defaults and are configurable; the in-process counters are documented as per-process.
- Access tokens are rejected after sign-out (revocation list, migration `039_access_token_revocations.sql`).
- Passwords set by an administrator reset must be changed on the next sign-in.
- Secure cookies are the default in compose and the env example.
- Realtime tickets are limited per user and in total; busy answers return 429.
- Request logs no longer include query strings; the setup code is kept out of production logs.
- LIKE wildcards are escaped in archive and document search.

### Reliability and scale
- Zip import streams the upload to a temp file with limits enforced while reading; concurrent imports are capped (one at a time by default).
- Download-all streams each entry instead of building the zip in memory.
- Text extraction runs on a bounded background queue.
- Attachment uploads check for an existing copy by hash before writing; failed uploads leave no stored files or empty records.
- Realtime reconnects with backoff, resyncs after reconnect, caps sockets and sends heartbeats.
- Scheduled sweeps run on one replica at a time (Postgres advisory lock); expired sessions and idle login attempts are purged.
- Notification fan-out writes in one insert per batch.
- Archive search indexes are built without blocking writes (`038_archive_search_indexes_concurrent.sql`, no-transaction migration marker).
- Shutdown and background jobs are guarded; `/ready` reports listener state.

### Clean code
- Timing, payload and output-size limits are named constants or config instead of bare numbers; one upload policy covers attachments, archive files and imports.

### Upgrade notes
- Run migrations 038 and 039 at a quiet time; 038 builds indexes concurrently.
- Set `TRUST_PROXY_HOPS` to match your proxy setup and check the real `.env` secrets before deploying.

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
