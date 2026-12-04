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

```
cp .env.example .env   # set secrets
docker compose up --build
docker compose exec api node dist/infrastructure/db/seed-cli.js   # demo data, if built
```

Web: http://localhost:8080. Local dev: `cd backend && npm run migrate && npm run dev`, `cd web && npm run dev`.

Tests: `npm test` in `backend` (needs embedded Postgres) and in `web`. Rules: docs/ENGINEERING_RULES.md.

Browser check (real UI, needs the API and web running with the demo seed; Chromium installed): `cd web && FINANCE_PASSWORD=<demo finance password> CHROME_PATH=/usr/bin/chromium npm run e2e:grant`. It registers a new account, the finance manager grants it a document type and a factory by clicking Set access and Save, then the new account saves a draft. Optional: `WEB_URL` (default http://localhost:5100), `NEW_USER_PASSWORD`, `SHOTS_DIR` for screenshots. Nothing is written to disk unless `SHOTS_DIR` is set.
