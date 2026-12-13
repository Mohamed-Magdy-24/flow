<p align="center">
  <img src="assets/icon.svg" alt="Flow logo" width="128" height="128">
</p>

# Flow

**Track every document from request to approval, across all factories.**

## What it is

Flow is a document-tracking and multi-stage accounting approval system for a company with multiple factories.

- Create and track business documents such as purchase requests and payment vouchers.
- Strict sequential approvals: department manager, factory manager, accounting, treasury, CFO, then GM.
- Paper handover tracking for documents that still move on paper.
- A chat thread on each document, with notifications.
- An archive of completed documents.
- Dashboards for finance leadership.
- An external portal for suppliers and customers.
- English interface with full Arabic (RTL) support.
- Available on web, Android and iOS.

## Status

Current build: login and roles (access token kept in memory, refresh token in an HttpOnly cookie), two factories, PR/CDV/PCV documents, 9-step and 2-step workflows, treasury payment (PAID status), gapless {TYPE}-{FACTORY}-{YYYY}-{NNNNN} numbers, inbox, timeline and handover, chat, attachments, delegation, dashboards and audit log for finance head, CFO and GM, append-only audit trail, in-app notifications, English and Arabic (RTL), light and dark themes. Not built yet: Excel/OCR import, Navision import, mobile app, push notifications, 2FA, supplier and customer portal, custody ledger states (rejected, settled, void).

## Run

### With Docker Compose

```
cp .env.example .env   # set POSTGRES_PASSWORD, JWT_ACCESS_SECRET, CORS_ORIGINS
                       # and COOKIE_SECURE=false for a local run over http://localhost
docker compose up --build
```

Web: http://localhost:8080. The API answers on the same origin at `/api/v1`, and the migrate
container runs the schema once before the API starts.

First run: while no Administrator exists the API writes a one-time setup code to the file named by
`SETUP_CODE_FILE` (Compose sets it to `/tmp/flow-setup-code`), and prints it in the log:
`docker compose logs api | grep "SETUP CODE"`. Open the sign-up page, choose Administrator, and
register with that code. The first account becomes the Administrator; the code is then used up.
Every other account, factory and department is created from inside the app. Nothing is seeded: a
fresh installation has no document types, no cycles and no accounts.

Health: `curl -s http://localhost:8080/api/v1/health` and `/api/v1/ready`.

### From source

Needs Node 20 or newer. The backend ships an embedded Postgres, so no database server has to be
installed for a local run.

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

`backend/.env` is the backend's own file; the web side reads `web/.env`. To use a Postgres server
you already run, point `DATABASE_URL` in `backend/.env` at it instead of `npm run pg`.

First run from source: with `NODE_ENV` not set to `production` the setup code is printed in the API
log as `=== FLOW SETUP CODE: ... ===`; register at the sign-up page with it as above.

Demo data for local development and tests (placeholder factories BNF/RNF, one account per role):
`cd backend && SEED_DEMO=true SEED_DEMO_PASSWORD=<password> npm run seed`. Every type and cycle it
creates is marked as demo data.

Tests: `npm test` in `backend` (needs embedded Postgres) and in `web`. Rules: docs/ENGINEERING_RULES.md.

Browser check (real UI, needs the API and web running with the demo seed; Chromium installed): `cd web && FINANCE_PASSWORD=<demo finance password> CHROME_PATH=/usr/bin/chromium npm run e2e:grant`. It registers a new account, the finance manager grants it a document type and a factory by clicking Set access and Save, then the new account saves a draft. Optional: `WEB_URL` (default http://localhost:5100), `NEW_USER_PASSWORD`, `SHOTS_DIR` for screenshots. Nothing is written to disk unless `SHOTS_DIR` is set.
