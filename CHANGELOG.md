# Changelog

## 1.5.7

- Whole-software style tranche: strict Dart analyzer (casts/inference/raw-types) with typed Strings/PayloadDto/Cubit/State boundaries, BlocSelector everywhere, PayloadDto.fromJson constructors, web PayloadDto boundary replacing any, Flutter pinned to 3.50.4 in CI. Backend audit verified clean (lint, npm audit 0 vulnerabilities).

## 1.5.6

- Split every hand-written mobile/web file over 200 lines (HomePage.css 443, all CSS, i18n/ARB parts, emulator tool); architecture guard now enforces <=200 for all hand-written mobile/web files, exempting only truly generated files.

## 1.5.5

Final Map DTO / Stateful tranche: every API, repository, Cubit and UI boundary now carries PayloadDto (or a feature DTO built from one) instead of a raw Map/JsonMap; the raw JSON map lives only inside PayloadDto, with typed display accessors and content equality. The onboarding tour step moved from StatefulWidget to OnboardingTourCubit, and the architecture guard now fails on any returning raw Map boundary or unclassified StatefulWidget. Remaining StatefulWidgets own controllers/lifecycle or isolated ephemeral sheet/gesture/drawing state.

## 1.5.4

Deferred mobile refactor tranche: reusable FlowLoadingView/FlowEmptyView/FlowErrorView adopted across feature screens (ad-hoc centered loading states eliminated), ListView.builder for the message thread, contact sheet and person picker, typed ContactDto/ConversationDto/MessageDto at the messaging repository boundary, and tightened architecture ratchets (Map< in features, builder and state-view baselines). StatefulWidget form controllers remain at their capped baseline; they own text/scroll controllers whose lifecycle is the widget's.

## Unreleased

Mobile form resilience and idempotent document actions: every mobile API call now times out (20 s; 90 s for file transfers) instead of hanging, and reads plus idempotency-keyed writes retry timeouts/dropped connections with backoff while unkeyed writes are never repeated. The server honours `Idempotency-Key` on every document action (submit, receive, approve, return, relay, purchase, pay, cancel, withdraw) with the claim inside the action's transaction, so a double tap or a retry after a lost answer replays the first 204 instead of a version conflict; mobile sends one key per intended submit/approve/return and locks actions while one is in flight. The new-document form autosaves its non-sensitive part to the device keystore (account-scoped, 7-day expiry, cleared on save; figures, the on-behalf person and credential-named fields are never kept), accepts Arabic-Indic numerals in amount/number fields, shows refusals inline under their field (including the server's per-field reasons), and the keyboard Next key walks the form keeping the focused field visible above the keyboard on small screens.

## 1.5.2

Signatures: keep several named signatures on your account (Settings → Signatures on web, account page on mobile), choose which one is active, rename or replace any of them. A signature is drawn or extracted from a photograph of one written on paper — only the extracted PNG is stored and shown, never the photograph. Approvals that need a signature are blocked until an active signature is on file, with an upload prompt in the approve and bulk-approve dialogs; the active signature is auto-placed on the paper and prints in both the full print and the inputs-only (Epson pre-printed form) print. Migration 098 moves existing single signatures into the new table as the active one.

## 1.5.1

Security and hardening patch: pinned outbound transport closes DNS-rebinding SSRF on every integration surface, pentest fixes (template injection, cache headers, NFC, timeouts), Idempotency-Key, per-user rate limits, readiness probe, SOLID god-class splits, secrets hardening (.gitignore, gitleaks config, Dependabot).

### Added
- Creating a paper is idempotent: the web and mobile forms send an `Idempotency-Key` per intended paper, and the server (migration 097) stores the first answer in the same transaction as the paper, so a double-submit or a retry after a lost answer replays it instead of raising a duplicate draft. The same key with a different body is refused; keys expire after 24 hours.
- Rate limits count authenticated requests against the account instead of the address, so a factory behind one NAT address no longer shares one budget between everyone. Sign-in and the token webhooks still count against the address.
- `/ready` is a real readiness probe, distinct from `/health` liveness: it answers 503 until the database responds, every shipped migration is applied and attachment storage is writable, and reports the rate-limit store and realtime listener state in its body.

## 1.5.0

One product version across backend, web and mobile (mobile build 10). This release lands the full overhaul: data-driven roles and access rules, strict document filters and shared saved filters, TOTP two-factor authentication, the acceptance core (canvas/node cycle control, auto-routing, per-type attachments and approval points, role-gated signatures, separated factories), Egyptian Tax Authority and Navision integrations with a Portal screen (mock-tested; live test pending credentials, see docs/INTEGRATIONS_LIVE_TEST.md), live full-motion cycle view with no simulated playback, and the PDF paper form: upload a form, detect its fields, fill on web or mobile, sign per field, and print the full paper or inputs only for pre-printed forms. Demo seeding is refused in production, so a deployment starts clean.


### Features
- Document lists can now be narrowed by creation-day range, amount range and currency, creator, current handler and factory, on web and mobile, under one strict filter schema: an unknown or malformed filter is refused instead of silently returning the unfiltered list. Filtering by another creator or handler needs the matching view capability, and an amount range is refused for accounts a rule withholds amounts from, so a filter cannot read what the screens mask.
- Saved filters can be renamed, edited to the current filter set, and shared with one person, one role or one factory. A shared filter is read-only for its recipients and grants no document access: applying it still passes through the list's own visibility rules.

### Added
- Navision sources sign in the way NAV's credential type demands: Windows (NTLM), NavUserPassword (username + web-service access key), Bearer or none, with a Test sign-in button that names what answered. Archive gains a Navision tab that reads papers live through the reader's own connection, so NAV decides what the account sees, plus date-range, filed-by-me, creator, with-files and ordering filters.
- A Portal screen: sign in with a Tax Portal user, read that company's papers, open, print or download the PDF. The sign-in is sealed per person and company and every use is audit-logged. Built against a mock Tax Portal; the screen says so until the live test in docs/INTEGRATIONS_LIVE_TEST.md passes.

### Fixes
- Reassigning a stage now moves the stage itself: the paper appears in the new holder's approvals, leaves the first holder's, and the audit line and the notice follow the move instead of announcing it before it happened.
- A stage that has been handed to one person can still be handed on by the others who could hold it, so a paper never strands when its holder is away. Someone whose only power over the paper is the reassignment right can also hand it on, and the audit line records which of the two grounds was used, so an administrative hand-over reads differently from a colleague's.
- `approvals.reassign` is a right again, held by administrators by default and by anyone the access screen grants it to. It had been granted to every signed-in account, which made "the stage's holder or the reassignment right" describe nobody in particular and made every hand-over record the right as its ground, including a stage holder passing their own stage on. A stage's own holders still hand their stage on without the right, and the screen offers the control to whichever of the two grounds applies.
- A person can only hand on a paper they can reach. Without that condition the reassignment right alone was enough, and a colleague who had been given the paper read-only could move its stage, as could an account in another factory. The right decides whether you may hand the paper on, not whether you may reach it at all.
- Saving an automation board no longer throws away the cards on it. Any refusal the canvas reported - a card that was not finished yet - made the save keep the empty fallback instead of what the person drew, so a reload showed an empty board.
- Publishing refuses a board the canvas is already refusing, with the same names, and an empty board cannot be published at all. Publish used to ask only whether the definition named things this installation has, so an empty board published as "version 1" and a half-built one as the next version, both live and both doing nothing.
- "Live on version N" appears only when that version holds cards, and Publish sends the version it just saved, so what goes live is the board on the screen.
- `parseDefinition` now returns the parsed definition alongside its issues, and null only when the shape itself cannot be read. "Has issues" used to be expressed as a null definition, which meant one value carried two meanings and the save read it as "store nothing"; if someone later restores the null-means-two-things shape while tidying, the cards start disappearing again.

## 1.3.0

Quality overhaul release: a full clean-code, architecture, testing and launch-readiness pass over the backend, the web app and the mobile app, with no change to the product's visual identity. Version is the same across the backend, the web app and the mobile app (mobile build 7).

### Architecture and clean code
- The mobile admin screens no longer run repository writes in widget state; admin work goes through Cubits like the rest of the app.
- The mobile messages and contacts screens read and write through a ContactsCubit instead of reaching the repository directly.
- The backend document service (601 lines) is split into four focused modules behind the same public surface; the archive service (541 lines) is split the same way.
- The backend account service is split by concern (core, registration, profile, access, capability, lifecycle, communication) behind a thin facade, with no behaviour change.
- Mobile files that held several Cubits are split to one Cubit per file; all 31 Cubit files now hold exactly one Cubit each.
- Mobile strings are migrated from the hand-maintained strings.dart to ARB localization: 642 keys per locale with identical English and Arabic key sets, and every value verified unchanged through the new facade, so no call site changed.

### Security
- The Content Security Policy no longer allows inline styles (`style-src 'self'` in the web nginx config), closing the item deferred in 1.1.0. An exhaustive search confirmed no runtime style injection and no CSS-in-JS dependency.
- A full security re-audit closed the release: all 18 backend routes verified authenticated and input-validated (only /health and /ready are public, by design), web tokens held in memory only with the refresh token in an HttpOnly cookie, mobile refresh tokens in secure storage for remember-me sessions only, and attachment storage verified against path traversal and Zip-Slip.
- Dependency check across all three lockfiles (696 locked packages) found no disclosed vulnerabilities.

### Responsive and UI consistency
- The web document table and dashboards pages gain responsive behaviour through CSS-only additions; the desktop layout is unchanged.

### Tests and coverage
- The web test suite grows from 4 files and 12 tests to 9 files and 53 tests, with new tests inside the documents, auth and dashboards feature folders.
- Coverage is measured and enforced for the backend and the web app (backend line coverage 93.5 percent, with floors set just under the measured values) and measured for mobile through mobile/tool/coverage.sh; the floors and the method are documented in docs/COVERAGE.md.
- The home-screen golden test no longer depends on the wall clock; the greeting takes an injected clock and the suite is green at 99 of 99.

### Load and endurance
- The load test asserts its SLO budgets and fails on a breach; the budgets are documented in docs/LOAD_SLO.md.
- A new soak test runs the hot flows for 15 minutes with latency, memory-growth and connection-pool gates. The baseline run passed with 67,797 operations, no unexpected statuses and no sustained memory growth; CI runs the same test as a five-minute gate on every change.

### Build, CI and release
- A release pipeline for the web app and the backend (release-web-backend.yml) verifies the tagged tree with the compose smoke test, builds versioned flow-api and flow-web images, and publishes the GitHub Release from the matching section of this file. The deployment model is documented in docs/DEPLOYMENT.md.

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
- Duplicate sign-up does not send an email notice to the existing owner; the attempt is recorded in the audit trail only.## [1.5.3] - 2026-12-26

- Mobile navigation now runs on go_router with typed FlowRoute paths, typed route-argument DTOs, an auth redirect guard, and safePop for dialogs and root screens.
- Added DocumentStatus enum and SiteDto, wired into the cycle graph and the new-document route arguments; reusable FlowLoadingView/FlowEmptyView/FlowErrorView state views.
- Document cards render through ListView.builder; architecture guard ratchets cap imperative pushes, StatefulWidget files, and Map< use in features; CI cancels superseded pull-request runs.


