<p align="center">
  <img src="assets/icon.svg" alt="Flow logo — Aurora Glass mark" width="128" height="128">
</p>

<p align="center">
  <em>The Aurora Glass mark: one paper at the centre — folded accent corner, three text
  lines, and a check badge on its bottom edge — inside two orbit rings carrying the eight
  stages of its approval cycle, each joined to the paper by a faint spoke. The logo is
  static everywhere; only the loading state orbits.</em>
</p>

# Flow

**Track every document from request to approval, across all factories.**

Flow is a document-tracking and multi-stage accounting approval system for a
company with multiple factories. Document types and their approval cycles are
defined by administrators inside the app — nothing about a factory's paper
flow is compiled in. A fresh installation starts empty: no document types, no
cycles, no accounts.

The product surface is 45 documented business features across three clients
(web, Android, and the API they share), in English and Arabic (RTL).

## What it does

### Documents and approval cycles

- Administrator-defined document types, each with its own form fields
  (English/Arabic labels), statuses, required attachments, and an ordered
  approval cycle built on a visual canvas. Editing a cycle creates a new
  workflow version; papers already in review keep the cycle they started on.
- Drafts, submission, sequential stage approvals, return-to-writer with a
  note and a resubmission deadline, reassignment of a stage to another
  holder, cancellation, and treasury payment marking.
- Automatic document numbering per type, factory, and year.
- Approvals queue (list and board views), an inbox of papers waiting on you,
  stage SLAs with overdue marking, and waiting-time sorting.
- Approver signatures captured at the moment of approval, printed on the
  paper's PDF voucher next to the approver's name and time.
- Approval delegation: a delegate acts with the delegator's authority while
  the delegation is active, and the timeline records both names.
- Paper handover and custody tracking for documents that still move on
  paper: every arrival, receipt, and hand-over, with who and when.
- Attachments, a chat thread on each document, direct messages between
  people, and realtime notifications over WebSocket.
- Budgets, dashboards for finance leadership, CSV exports, and a printable
  PDF voucher per document with a QR link back to the paper.
- Saved filters and search over the document list.

### Access control

- 16 built-in roles (standard user through CFO, GM, and Administrator),
  assigned per factory, with an "all factories" view for cross-site roles.
- 71 enforced capabilities across 12 areas, granted per role and adjustable
  per person, plus a rules engine for document-type, stage, and
  amount-conditioned grants and denials, access requests, and per-paper
  permissions.
- Append-only, hash-chained audit trail of every action, with an audit log
  screen for the people allowed to see it.
- Sign-in with short-lived access tokens (kept in memory on web), rotating
  refresh tokens in an HttpOnly cookie, Argon2 password hashing, login
  lockout, and token revocation on sign-out. Optional TOTP two-step
  verification (authenticator app, single-use recovery codes, administrator
  reset behind its own capability) can be enrolled per account.

### Archive

- A searchable archive of completed papers and standalone files: zip import,
  background text extraction (including OCR) so files are findable by
  content, linking archive items to live documents, and an auto-archive
  policy that files finished papers after a configured number of days.

### Automations

- A visual automation canvas: triggers (paper created, submitted, approved,
  returned, deadline passed, webhook, schedule), conditions, branches,
  loops, waits, and actions, published as immutable versions with a full
  run log. Definitions name only things the installation already has and
  are checked at publish time.

### Integrations

- **Connections belong to a person.** Each account connects its own external
  systems, shares a connection explicitly with a person, role, or factory,
  and can take the share back. Secrets are sealed with AES-256-GCM and are
  never returned to anyone, administrators included; every use is logged
  with who used whose connection, for what, and how it ended.
- **Generic OData sources** (pull, write-back, and push rules) aimed at
  ERP systems such as Dynamics NAV: service URL, entity set, key field,
  filter, and field map are configuration entered per connection, and
  reference values from the source can be shown beside a paper. Built and
  tested against fixtures; **no live NAV instance has been connected yet**,
  so the first real connection is the real test.
- **Egyptian Tax Authority e-invoicing**: invoice generation from a paper,
  schema validation, signing through an external bridge that holds the USB
  certificate, submission, and an attempts log, configured under
  Settings → E-invoicing. Built and tested against the documented API;
  **it has never called the live ETA portal** — going live needs the
  registration data, certificate, bridge host, and a preproduction run.

### Clients

- **Web** (React): the full product, English and Arabic with RTL layout,
  light and dark themes with accent choices, responsive down to phone
  widths.
- **Android** (Flutter, Cubit-based): the same workflows on the phone,
  English and Arabic. There is no iOS build in this repository.
- **API**: one REST API under `/api/v1` serves both clients.

### Not built yet

- SSO (sign-in is password plus optional TOTP two-step verification).
- Push notifications are built (Web Push subscriptions, VAPID, per-user preferences; see docs/PUSH_NOTIFICATIONS.md).
- A supplier/customer portal.
- Excel import and bulk user import/invites.
- Live proof of the ETA and NAV integrations, as noted above.

## Architecture

| Part | Stack | Where |
| --- | --- | --- |
| Backend API | Node 20+, TypeScript, Fastify 5, Zod, PostgreSQL 16 | `backend/` |
| Web app | React 18, TypeScript, Vite, React Query, i18next | `web/` |
| Mobile app | Flutter, flutter_bloc (Cubits), ARB localization | `mobile/` |
| Database | PostgreSQL; 104 migrations in `backend/migrations/` | — |
| Deployment | One host, Docker Compose (db, migrate, api, web/nginx) | `docker-compose.yml` |

The backend is layered — `domain/` (roles, capabilities, rules, workflow,
ETA, OData), `application/` (services), `infrastructure/` (repositories,
storage, realtime, PDF, jobs), `interfaces/http/` (29 route modules) — with
composition in `backend/src/composition.ts`. Attachments live on local disk
in a volume; there is no object storage or virus scanning wired in.

Scale note, honestly: the bundled Compose stack runs exactly one API
container, and request/sign-in limits are counted per process in memory.
Running several API replicas needs a shared store first (see
`.env.example`). Scheduled sweeps already coordinate through a Postgres
advisory lock.

## Run

### With Docker Compose

```
cp .env.example .env   # set POSTGRES_PASSWORD, a random JWT_ACCESS_SECRET
                       # (openssl rand -hex 32), and CORS_ORIGINS
docker compose up --build
```

Web: http://localhost:8080. The API answers on the same origin at `/api/v1`,
and the migrate container applies the schema once before the API starts.
Keep `COOKIE_SECURE=true` behind TLS (browsers also accept Secure cookies on
`http://localhost`); set it to `false` only temporarily for plain HTTP on a
LAN address.

First run: while no Administrator exists, the API writes a one-time setup
code to the file named by `SETUP_CODE_FILE` (Compose sets
`/tmp/flow-setup-code`); in production it is never printed in the logs.
Read it once with `docker compose exec api cat /tmp/flow-setup-code`. Open
the sign-up page, choose Administrator, and register with that code. The
first account becomes the Administrator and the code is used up. Every
other account, location, department, document type, and cycle is created
from inside the app.

Health: `curl -s http://localhost:8080/api/v1/health` (liveness) and `/api/v1/ready` (readiness: database, applied migrations and attachment storage, with the rate-limit store and realtime listener reported).

Keep the integration-secret key volume (`keydata`) with your database
backup: without it, every stored integration secret must be entered again.

### From source

Needs Node 20 or newer. The backend ships an embedded Postgres, so no
database server has to be installed for a local run.

```
cd backend
cp .env.example .env          # DATABASE_URL already points at the embedded database
npm install
npm run pg                    # embedded Postgres on 5433, database flowdb, user flow / password flow
npm run migrate               # in a second terminal, from the same directory
npm run dev                   # API on http://localhost:4000
```

```
cd web
cp .env.example .env          # VITE_API_URL=http://localhost:4000/api/v1
npm install
npm run dev                   # web on http://localhost:5173
```

`backend/.env` is the backend's own file; the web side reads `web/.env`. To
use a Postgres server you already run, point `DATABASE_URL` in
`backend/.env` at it instead of `npm run pg`.

First run from source: with `NODE_ENV` not set to `production` the setup
code is printed in the API log as `=== FLOW SETUP CODE: ... ===`; register
at the sign-up page with it as above.

Demo data for local development and tests (placeholder factories, one
account per role): `cd backend && SEED_DEMO=true
SEED_DEMO_PASSWORD=<password> npm run seed`. Every type and cycle it creates
is marked as demo data.

### Mobile (Android)

Needs the Flutter SDK (CI uses Flutter 3.50.4).

```
cd mobile
flutter pub get
flutter run --dart-define=API_URL=http://<host>:8080
```

Without `API_URL` compiled in, the server address is typed once at sign-in.

## Tests

- Backend: `cd backend && npm test` (Vitest; needs the embedded Postgres),
  plus `npm run test:load` and `npm run test:soak` for the load/SLO and
  endurance gates in `docs/LOAD_SLO.md`.
- Web: `cd web && npm test`.
- Mobile: `cd mobile && flutter analyze && flutter test`.

Coverage floors and how they are enforced: `docs/COVERAGE.md`.
Engineering rules: `docs/ENGINEERING_RULES.md`.

## CI/CD and releases

GitHub Actions, all actions pinned by SHA:

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `ci.yml` | PRs and pushes to `main` | Backend typecheck/lint/test/coverage floor/audit, fresh-install boot check, soak gate, web lint/test/coverage/build/audit, Docker image builds, mobile analyze/test/l10n checks |
| `compose-smoke.yml` | Pushes to `main` | Builds the production images, boots the full Compose stack, hits health through nginx |
| `release-on-merge.yml` | Every push to `main` | Tags `build-<backend version>-<run number>` and publishes a GitHub Release with the backend image, built web app, and signed Android APK — only after the CI checks for that exact commit are green |
| `release-web-backend.yml` | `v*` tags | Verifies the tagged tree with the full Compose stack, builds versioned `flow-api`/`flow-web` images, publishes the GitHub Release from the matching `CHANGELOG.md` section. Manual runs are dry runs |
| `mobile-release.yml` | `mobile-v*` tags | Tests and builds the Android app, publishes it as a GitHub Release |
| `mobile-screenshots.yml` | Manual | Drives the app on an emulator against a demo backend and attaches real screenshots |

Deployment is deliberately simple: one host checks out a release tag and
runs `docker compose up -d --build`; migrations apply automatically before
the API starts. There is no Kubernetes and no image registry. Full model,
upgrade, and rollback notes: `docs/DEPLOYMENT.md`.

Version state: one product version, 1.5.7, across `backend/package.json`,
`web/package.json` and the mobile app (1.5.7+17); `CHANGELOG.md` carries
the 1.5.7 section, and every merge publishes a `build-1.5.7-<run>`
release. `docs/DEPLOYMENT.md` describes the one-version model.

## Documentation

- `docs/RUNNING.md` — running the release, ports, first administrator, demo data
- `docs/DEPLOYMENT.md` — release model, deploying, upgrading, rollback
- `docs/AUTOMATION.md` — automation engine design
- `docs/CONNECTIONS.md` — the per-person connection rule, in English and Arabic
- `docs/eta-einvoicing.md`, `docs/eta-signing-bridge.md` — ETA integration and signing bridge
- `docs/ACCESS_RULES.md` — the access-rules engine
- `docs/DESIGN_SYSTEM.md` — design tokens and themes
- `docs/COVERAGE.md`, `docs/LOAD_SLO.md`, `docs/SOAK_BASELINE.md` — quality gates
- `docs/ENGINEERING_RULES.md` — how changes are made here
- `CHANGELOG.md` — release history; `SECURITY.md` — reporting a vulnerability
